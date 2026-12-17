

export type Person = {
    id: number;
    username: string;
    role?: string;
    organization?: string;
    expertise?: string | null;
    avatar_url?: string | null;
    verified?: boolean;
    bio?: string | null
};


export type Friendship = {
    id: number;
    requester_id: number;
    receiver_id: number;
    status: "pending" | "accepted" | "declined";
    created_at: string;
    updated_at: string;
};

export type FriendshipListItem = Friendship & {
    other_user: Person;
    mutual_connections?: number;
};
