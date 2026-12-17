from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field
from validation import MAX_INT32


class FriendRequestCreate(BaseModel):
    """Validate the recipient, the sender comes from authentication."""
    model_config = ConfigDict(extra="forbid")
    receiver_id: int = Field(gt=0, le=MAX_INT32, strict=True)

class FriendshipRead(BaseModel):
    """Return a saved friendship using its database attributes."""
    model_config = ConfigDict(from_attributes=True)
    id: int
    requester_id: int
    receiver_id: int
    status: Literal["pending", "accepted", "declined"]
    created_at: datetime
    updated_at: datetime



class FriendPersonRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    username: str
    expertise: str | None = None
    avatar_url: str | None = None
    verified: bool = False
    bio: str | None = None


class FriendshipListItem(FriendshipRead):
    other_user: FriendPersonRead
    mutual_connections: int = 0
