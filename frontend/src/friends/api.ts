import type { FriendshipListItem, Person } from  "./types/friends";
// import type { Friendship } from "./types/friends";
import { api } from "../utils/api";

export async function getCurrentUser(): Promise<Person> {
    const response = await api("/auth/me");
    if(!response.ok)
        throw new Error(`Failed to fetch current user (${response.status})`);
    const user: Person = await response.json();
    return user;
}

export async function getConnections(): Promise<FriendshipListItem[]> {
    const response = await api("/friends");
    if(!response.ok)
        throw new Error(`Failed to fetch Connections (${response.status})`);
    const connections: FriendshipListItem[] = await response.json();
    return connections;
}

export async function getIncomingrequests(): Promise<FriendshipListItem[]> {
    const response = await api("/friends/requests/incoming");
    if(!response.ok)
        throw new Error(`Failed to fetch incoming requests (${response.status})`);
    const requests: FriendshipListItem[] = await response.json();
    return requests;
}

export async function respondToFriendrequests(
    requestId: number,
    action: "accept" | "decline",
): Promise<void> {
    const response = await api(`/friends.requests/${requestId}/${action}`, {
        method: "POST",
    })
    if(!response.ok)
        throw new Error(`Could not ${action} friend request (${response.status})`);
}