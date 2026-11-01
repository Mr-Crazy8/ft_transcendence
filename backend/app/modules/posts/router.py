from fastapi import APIRouter, status, Depends, HTTPException
from modules.posts.schemas import post_response, post_create, post_update
from schemas import Post, user
from modules.auth.session import get_current_user
from databases import get_db
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import select

router = APIRouter(prefix="/posts", tags=["posts"])

@router.post("", response_model=post_response, status_code=201)
async def create_post(payload: post_create, current_user: user = Depends(get_current_user), db: Session = Depends(get_db)):
    # pass
    post = Post(content=payload.content, author_id=current_user.id)
    db.add(post)
    db.commit()
    db.refresh(post, attribute_names=["author"])
    return post

@router.get("", response_model=list[post_response])
async def list_posts(db: Session = Depends(get_db), limit: int = 50):
    # pass
    return( db.execute(select(Post).options(joinedload(Post.author)).order_by(Post.created_at.desc()).limit(limit)).scalars().all())

@router.delete("/{post_id}", status_code=204)
async def delete_posts(post_id: int, current_user: user = Depends(get_current_user), db: Session = Depends(get_db)):
    # pass
    post = db.get(Post, post_id)
    if post is None:
        raise HTTPException(status_code=404, detail="Post no found")
    if post.author_id != current_user.id:
        raise HTTPException(status_code=403, detail="Error")
    db.delete(post)
    db.commit()
