from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class FriendRequestCreate(BaseModel):
    """Validate the recipient, the sender comes from authentication."""
    model_config = ConfigDict(extra="forbid")
    receiver_id: int = Field(gt=0, strict=True)

class FriendshipRead(BaseModel):
    """Return a saved friendship using its database attributes."""
    model_config = ConfigDict(from_attributes=True)
    id: int
    requester_id: int
    receiver_id: int
    status: Literal["pending", "accepted", "declined"]
    created_at: datetime
    updated_at: datetime