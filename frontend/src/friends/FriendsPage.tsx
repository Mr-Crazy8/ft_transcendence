import { RequestCard } from "./components/RequestCard";
import { ConnectionCard } from "./components/ConnectionCard";
import { PageHeading } from "./components/PageHeading";
import { ConnectionsTabs } from "./components/ConnectionsTabs";
import { ListToolbar } from "./components/ListToolbar";
import { useState, useEffect } from "react";
import { getCurrentUser, getConnections, getIncomingrequests, respondToFriendrequests} from "./api";
import type { Person } from "./types/friends";
import type { FriendshipListItem } from "./types/friends";

export function FriendsPage()
{
    const [connections, setConnections] = useState<FriendshipListItem[]>([]);
    const [friendships, setFriendships] = useState<FriendshipListItem[]>([]);
    const [activeView, setActiveView] = useState<"connections" | "requests">("connections");

    const [currentUser, setCurrentUser] = useState<Person | null>(null);
    const [userError, setUserError] = useState("");
    useEffect(() => {
        getCurrentUser().then(setCurrentUser).catch(() =>
            setUserError("Could not load your account"));
        getConnections().then(setConnections)
        .catch((error) => console.error("Could not load connections: ", error));
        getIncomingrequests().then(setFriendships)
        .catch((error) => console.error("Could not load incoming requests:", error));
    }, []);
    const receivedRequests = friendships.filter(
        (friendship) =>
        friendship.status === "pending"
    );
    async function updateRequestStatus(requestId: number, action: "accepted" | "declined") {
    try{
        await respondToFriendrequests(requestId, action);
    }
    catch {
        setUserError(`Could not `)
    }

    setFriendships((current) =>
    current.map((friendship) => {
      if (friendship.id !== requestId) return friendship;
        return {
            ...friendship,
            status: status,
            updated_at: acceptedAt,
            };
            })
        );
    }

    return (
        <div className="min-h-screen bg-slate-950 p-6 text-gray-200">
            <p>{userError || (currentUser ? `Signed in as ${currentUser.username}` : "Loading account…")}</p>
        <PageHeading   title={activeView === "requests" ? "Connection requests" : "Connections"}
        description={activeView === "requests"
        ? "A new perspective starts with a connection. Choose who joins your network."
        : "Manage and engage with your network."
    }/>
        <ConnectionsTabs connectionsCount={connections.length}
            requestsCount={receivedRequests.length}
            activeView={activeView}
            onViewChange={setActiveView}/>
        {activeView === "connections" && connections.length === 0 && (
            <p className="rounded-xl border border-slate-700 p-5 text-sm text-gray-400">
                No Connections yet
            </p>
        )}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
     {activeView === "connections" &&
        connections.map((connection) => (
            <ConnectionCard
                key={connection.id}
                person={connection.other_user}
                connectedDate={connection.updated_at}
            />
        ))}

        </div>
        {activeView === "requests" && (
        <section>
                <ListToolbar count={receivedRequests.length} label="pending requests"/>
                {receivedRequests.length == 0 && (
                    <p className="rounded-xl border border-slate-700 p-5 text-sm text-gray-400">
                        No pending requests
                    </p>
                )}
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {receivedRequests.map((request) => (
                    <RequestCard key={request.id} person={request.other_user} receivedDate={request.created_at}
                        onAccept={() => updateRequestStatus(request.id, "accepted")}
                        onDecline={() => updateRequestStatus(request.id, "declined")}/>
                    )
                )}
                </div>
        </section>
        )}
        </div>
    );
}
