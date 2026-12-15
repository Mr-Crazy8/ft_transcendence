from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Path, Query, Request
from rate_limit import limiter
from modules.posts.schemas import (
    CommentCreate,
    CommentResponse,
    CommentUpdate,
    LikeResponse,
    PostContent,
    PostResponse,
)
from modules.auth.session import get_current_user, get_optional_user, require_not_failed
from databases import get_db
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import delete, func, select
from sqlalchemy.exc import IntegrityError
from modules.posts.model import Post, PostLike, Comment, CommentLike
from modules.auth.models import User
from datetime import datetime, timezone
from modules.chat.service import create_notifications, notify_in_background, push_notifications
from modules.friends.service import accepted_friend_ids, list_friends
from modules.interview.verification import is_user_verified
from validation import MAX_OFFSET, PositiveId

router = APIRouter(prefix="/posts", tags=["posts"])

def serialize_post(db: Session, post: Post, liked_by_me: bool = False) -> PostResponse:
    response = PostResponse.model_validate(post)
    response.author.verified = is_user_verified(post.author)
    response.liked_by_me = liked_by_me
    return response


def _liked_post_ids(db: Session, post_ids: list[int], current_user: User | None) -> set[int]:
    if current_user is None or not post_ids:
        return set()
    rows = db.execute(
        select(PostLike.post_id).where(
            PostLike.user_id == current_user.id,
            PostLike.post_id.in_(post_ids),
        )
    ).scalars().all()
    return set(rows)

def serialize_comment(db: Session, comment: Comment) -> CommentResponse:
    response = CommentResponse.model_validate(comment)
    response.author.verified = is_user_verified(comment.author)
    return response


def _comment_audience(db: Session, comment: Comment, actor_id: int) -> tuple[list[int], bool]:
    """Who hears about changes to a comment: the parent comment's author for a reply,
    otherwise the post's author (same rule as creating it). Never the actor."""
    if comment.parent_id is not None:
        parent = db.get(Comment, comment.parent_id)
        recipient = parent.author_id if parent is not None else None
        is_reply = True
    else:
        post = db.get(Post, comment.post_id)
        recipient = post.author_id if post is not None else None
        is_reply = False
    if recipient is None or recipient == actor_id:
        return [], is_reply
    return [recipient], is_reply
    

@router.post("", response_model=PostResponse, status_code=201)
@limiter.limit("10/minute")
def create_post(request: Request, background: BackgroundTasks, payload: PostContent, current_user: User = Depends(require_not_failed), db: Session = Depends(get_db)):
    # pass
    post = Post(content=payload.content.strip(), author_id=current_user.id)
    db.add(post)
    db.commit()
    db.refresh(post, attribute_names=["author"])
    notify_in_background(db, background, list(accepted_friend_ids(db, current_user.id)), f"{current_user.username} created a new post")
    return serialize_post(db, post)

@router.get("", response_model=list[PostResponse])
def list_posts(
    current_user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0, le=MAX_OFFSET),
):
    posts = db.execute(select(Post).options(joinedload(Post.author)).order_by(Post.created_at.desc()).offset(offset).limit(limit)).scalars().all()
    liked_ids = _liked_post_ids(db, [p.id for p in posts], current_user)
    return [serialize_post(db, p, liked_by_me=(p.id in liked_ids)) for p in posts]
    # pass
    # return(db.execute(select(Post).options(joinedload(Post.author), selectinload(Post.likes), selectinload(Post.comment))).order_by(Post.created_at.desc()).offset(offset).limit(limit)).scalars().all())

@router.get("/{post_id}", response_model=PostResponse)
def get_post(
    post_id: PositiveId,
    current_user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    post = db.execute(select(Post).where(Post.id == post_id).options(joinedload(Post.author))).scalar_one_or_none()
    if post is None:
        raise HTTPException(status_code=404, detail="Post not found")
    liked_ids = _liked_post_ids(db, [post.id], current_user)
    return serialize_post(db, post, liked_by_me=(post.id in liked_ids))

@router.get("/user/{username}", response_model=list[PostResponse])
def list_own_posts(
    username: str = Path(..., max_length=20, pattern=r"^[A-Za-z0-9_-]+$"),
    current_user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0, le=MAX_OFFSET),
):
    author = db.execute(select(User).where(func.lower(User.username) == username.lower())).scalar_one_or_none()
    if author is None:
        raise HTTPException(status_code=404, detail="User not found")
    posts = db.execute(select(Post).where(Post.author_id == author.id).options(joinedload(Post.author)).order_by(Post.created_at.desc()).offset(offset).limit(limit)).scalars().all()
    liked_ids = _liked_post_ids(db, [p.id for p in posts], current_user)
    return [serialize_post(db, p, liked_by_me=(p.id in liked_ids)) for p in posts]
    # return(db.execute(select(Post).where(Post.author_id == author.id).options(joinedload(Post.author), selectinload(Post.likes), selectinload(Post.comment))).order_by(Post.created_at.desc()).offset(offset).limit(limit)).scalars().all())

@router.delete("/{post_id}", status_code=204)
@limiter.limit("20/minute")
def delete_posts(request: Request, background: BackgroundTasks, post_id: PositiveId, current_user: User = Depends(require_not_failed), db: Session = Depends(get_db)):
    # pass
    post = db.get(Post, post_id)
    if post is None:
        raise HTTPException(status_code=404, detail="Post not found")
    if post.author_id != current_user.id:
        raise HTTPException(status_code=403, detail="You can't delete this post")
    db.delete(post)
    db.commit()
    notify_in_background(db, background, list(accepted_friend_ids(db, current_user.id)), f"{current_user.username} deleted a post")

@router.patch("/{post_id}", response_model=PostResponse)
@limiter.limit("20/minute")
def edit_post(request: Request, background: BackgroundTasks, payload: PostContent, post_id: PositiveId, current_user: User = Depends(require_not_failed), db: Session = Depends(get_db)):
    post = db.get(Post, post_id)
    if post is None:
        raise HTTPException(status_code=404, detail="Post not found")

    if post.author_id != current_user.id:
        raise HTTPException(status_code=403, detail="You can't edit this post (isn't yours)")

    new_content = payload.content.strip()
    if new_content == post.content:
        db.refresh(post, attribute_names=["author", "edited_at"])
        return serialize_post(db, post)

    post.content = new_content
    post.edited_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(post, attribute_names=["author", "edited_at"])
    notify_in_background(db, background, list(accepted_friend_ids(db, current_user.id)), f"{current_user.username} updated a post")
    return serialize_post(db, post)


@router.get("/{post_id}/like", response_model=LikeResponse)
def like_status(post_id: PositiveId, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if db.get(Post, post_id) is None:
        raise HTTPException(status_code=404, detail="Post not found")
    like = db.execute(select(PostLike).where(PostLike.post_id == post_id, PostLike.user_id == current_user.id)).scalar_one_or_none()
    count = db.scalar(select(func.count(PostLike.id)).where(PostLike.post_id == post_id)) or 0
    return {"liked": like is not None, "like_count": count}

@router.post("/{post_id}/like", response_model=LikeResponse)
@limiter.limit("60/minute")
def toggle_like(request: Request, background: BackgroundTasks, post_id: PositiveId, current_user: User = Depends(require_not_failed), db: Session = Depends(get_db)):
    post = db.get(Post, post_id)
    if post is None:
        raise HTTPException(status_code=404, detail="Post not found")
    like = db.execute(select(PostLike).where(PostLike.post_id == post_id, PostLike.user_id == current_user.id)).scalar_one_or_none()
    inserted = False
    if like is None:
        db.add(PostLike(post_id=post_id, user_id=current_user.id))
        liked = True
        try:
            db.commit()
            inserted = True
        except IntegrityError:
            db.rollback()
            liked = True
    else:
        db.execute(delete(PostLike).where(PostLike.post_id == post_id, PostLike.user_id == current_user.id))
        db.commit()
        liked = False
        if post.author_id != current_user.id:
            notify_in_background(db, background, post.author_id, f"{current_user.username} unliked your post")
    if inserted and post.author_id != current_user.id:
        notify_in_background(db, background, post.author_id, f"{current_user.username} liked your post")
    count = db.scalar(select(func.count(PostLike.id)).where(PostLike.post_id == post_id)) or 0
    return {"liked": liked, "like_count": count}



@router.get("/{post_id}/comments", response_model=list[CommentResponse])
def list_comm(post_id: PositiveId, current_user: User | None = Depends(get_optional_user), db: Session = Depends(get_db), limit: int = Query(100, ge=1, le=200), offset: int = Query(0, ge=0, le=MAX_OFFSET)):
    if db.get(Post, post_id) is None:
        raise HTTPException(status_code=404, detail="Post not found")
    comments = db.execute(
        select(Comment)
        .where(Comment.post_id == post_id)
        .options(joinedload(Comment.author))
        .order_by(Comment.created_at.asc())
        .offset(offset)
        .limit(limit)
    ).scalars().all()
    liked_ids: set[int] = set()
    if current_user is not None and comments:
        liked_ids = set(db.scalars(
            select(CommentLike.comment_id).where(
                CommentLike.user_id == current_user.id,
                CommentLike.comment_id.in_([c.id for c in comments]),
            )
        ).all())
    for c in comments:
        c.liked_by_me = c.id in liked_ids  # plain attribute read by CommentResponse
    return [serialize_comment(db, c) for c in comments]


@router.post("/{post_id}/comments", response_model=CommentResponse, status_code=201)
@limiter.limit("30/minute")
def creat_comm(request: Request, background: BackgroundTasks, payload: CommentCreate, post_id: PositiveId, current_user: User = Depends(require_not_failed), db: Session = Depends(get_db)):
    post = db.get(Post, post_id)
    if post is None:
        raise HTTPException(status_code=404, detail="Post not found")
    parent = None
    if payload.parent_id is not None:
        parent = db.get(Comment, payload.parent_id)
        if parent is None or parent.post_id != post_id:
            raise HTTPException(status_code=404, detail="Parent comment not found")
    comment = Comment(
        post_id=post_id,
        author_id=current_user.id,
        parent_id=payload.parent_id,
        content=payload.content,
    )
    db.add(comment)
    db.commit()
    db.refresh(comment, attribute_names=["author"])
    if parent is not None:
        if parent.author_id != current_user.id:
            notify_in_background(db, background, parent.author_id, f"{current_user.username} replied to your comment")
    elif post.author_id != current_user.id:
        notify_in_background(db, background, post.author_id, f"{current_user.username} commented on your post")
    return serialize_comment(db, comment)


@router.patch("/{post_id}/comments/{comment_id}", response_model=CommentResponse)
@limiter.limit("30/minute")
def edit_comm(request: Request, background: BackgroundTasks, post_id: PositiveId, comment_id: PositiveId, payload: CommentUpdate, current_user: User = Depends(require_not_failed), db: Session = Depends(get_db)):
    comment = db.get(Comment, comment_id)
    if comment is None or comment.post_id != post_id:
        raise HTTPException(status_code=404, detail="Comment not found")
    if comment.author_id != current_user.id:
        raise HTTPException(status_code=403, detail="You can't edit this comment")
    changed = payload.content != comment.content
    comment.content = payload.content
    comment.edited_at = datetime.now(timezone.utc)
    db.commit()
    if changed:
        recipients, is_reply = _comment_audience(db, comment, current_user.id)
        what = "their reply to your comment" if is_reply else "their comment on your post"
        payloads = create_notifications(db, recipients, f"{current_user.username} edited {what}")
        background.add_task(push_notifications, payloads)
    db.refresh(comment, attribute_names=["author", "edited_at", "like_count"])
    comment.liked_by_me = db.execute(
        select(CommentLike.id).where(CommentLike.comment_id == comment.id, CommentLike.user_id == current_user.id)
    ).first() is not None
    return serialize_comment(db, comment)


@router.delete("/{post_id}/comments/{comment_id}", status_code=204)
@limiter.limit("30/minute")
def del_comm(request: Request, background: BackgroundTasks, post_id: PositiveId, comment_id: PositiveId, current_user: User = Depends(require_not_failed), db: Session = Depends(get_db)):
    comment = db.get(Comment, comment_id)
    if comment is None or comment.post_id != post_id:
        raise HTTPException(status_code=404, detail="Comment not found")
    if comment.author_id != current_user.id:
        raise HTTPException(status_code=403, detail="You can't delete this comment")
    recipients, is_reply = _comment_audience(db, comment, current_user.id)
    db.delete(comment)
    db.commit()
    what = "their reply to your comment" if is_reply else "their comment on your post"
    payloads = create_notifications(db, recipients, f"{current_user.username} deleted {what}")
    background.add_task(push_notifications, payloads)


@router.post("/{post_id}/comments/{comment_id}/like", response_model=LikeResponse)
@limiter.limit("60/minute")
def toggle_comment_like(request: Request, background: BackgroundTasks, post_id: PositiveId, comment_id: PositiveId, current_user: User = Depends(require_not_failed), db: Session = Depends(get_db)):
    comment = db.get(Comment, comment_id)
    if comment is None or comment.post_id != post_id:
        raise HTTPException(status_code=404, detail="Comment not found")
    like = db.execute(select(CommentLike).where(CommentLike.comment_id == comment_id, CommentLike.user_id == current_user.id)).scalar_one_or_none()
    inserted = False
    if like is None:
        db.add(CommentLike(comment_id=comment_id, user_id=current_user.id))
        liked = True
        try:
            db.commit()
            inserted = True
        except IntegrityError:
            db.rollback()
            liked = True
    else:
        db.execute(delete(CommentLike).where(CommentLike.comment_id == comment_id, CommentLike.user_id == current_user.id))
        db.commit()
        liked = False
        if comment.author_id != current_user.id:
            notify_in_background(db, background, comment.author_id, f"{current_user.username} unliked your comment")
    count = db.scalar(select(func.count(CommentLike.id)).where(CommentLike.comment_id == comment_id)) or 0

    if inserted and comment.author_id != current_user.id:
        notify_in_background(db, background, comment.author_id, f"{current_user.username} liked your comment")
    return {"liked": liked, "like_count": count}