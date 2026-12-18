import { io, Socket } from 'socket.io-client';
import { getAccessToken, onSessionEnd, tryRefresh as refreshSession } from '../api/api';
import { devLog } from '../utils/devLog';

type Listener<T = never> = (data: T) => void;
type RawListener = (data: unknown) => void;

const TRANSPORT_ERRORS = new Set(['websocket error', 'xhr poll error', 'timeout']);


class SocketManager {
    private socket: Socket | null = null;
    private refreshingAuth = false;
    private authRetryUsed = false;


    private listeners = new Map<string, Set<RawListener>>();

    private userId: number | null = null;


    private pendingDisconnect: ReturnType<typeof setTimeout> | null = null;


    constructor() {
        onSessionEnd(() => this.disconnect());
    }

    private createSocket(): Socket {
        const socket = io('/', {
            path: '/sockets',
            withCredentials: true,
            autoConnect: false,
            transports: ['websocket', 'polling'],
            auth: (cb: (data: { token: string }) => void) =>
                cb({ token: getAccessToken() ?? '' }),
        });

        socket.on('connect', () => {
            this.authRetryUsed = false;
            devLog('[socket] connected');
        });
        socket.on('disconnect', (reason) => {
            devLog('[socket] disconnected:', reason);

            if (reason === 'io server disconnect' && getAccessToken()) {
                this.authRetryUsed = false;
                socket.connect();
            }
        });
        socket.on('connect_error', (err) => {

            if (err?.message) devLog('[socket] connect_error:', err.message);
            if (TRANSPORT_ERRORS.has(err?.message ?? '')) return;
            void this.recoverAuth();
        });

        for (const [event, callbacks] of this.listeners) {
            for (const cb of callbacks) socket.on(event, cb);
        }
        return socket;
    }

    private async recoverAuth(): Promise<void> {
        if (this.refreshingAuth || this.authRetryUsed) return;
        this.refreshingAuth = true;
        this.authRetryUsed = true;
        try {
            const refreshed = await refreshSession();
            if (refreshed && this.socket && getAccessToken()) {
                this.socket.disconnect();
                this.socket.connect();
            }
        } finally {
            this.refreshingAuth = false;
        }
    }


    private cancelPendingDisconnect(): void {
        if (this.pendingDisconnect !== null) {
            clearTimeout(this.pendingDisconnect);
            this.pendingDisconnect = null;
        }
    }

    connect(userId?: number): void {
        if (!getAccessToken()) return;
        this.cancelPendingDisconnect();
        if (userId !== undefined) {
            if (this.socket && this.userId !== null && this.userId !== userId) {
                this.disconnect();
            }
            this.userId = userId;
        }
        if (!this.socket) {
            this.socket = this.createSocket();
        }
        if (!this.socket.connected && !this.socket.active) {
            this.socket.connect();
        }
    }

    disconnect(): void {
        this.cancelPendingDisconnect();
        this.socket?.disconnect();
        this.socket = null;
        this.userId = null;
        this.authRetryUsed = false;
    }

    release(): void {
        this.cancelPendingDisconnect();
        this.pendingDisconnect = setTimeout(() => {
            this.pendingDisconnect = null;
            this.disconnect();
        }, 0);
    }


    emit(event: string, payload: unknown): void {
        if (!this.socket) this.connect();
        if (!this.socket?.connected) return;
        this.socket.emit(event, payload);
    }

    async emitWithAck<T>(event: string, payload: unknown, timeoutMs = 8000): Promise<T> {
        if (!this.socket) this.connect();
        const socket = this.socket;
        if (!socket || !socket.connected) {
            throw new Error('offline');
        }
        return socket.timeout(timeoutMs).emitWithAck(event, payload) as Promise<T>;
    }


    on<T = never>(event: string, callback: Listener<T>): void {
        const fn = callback as unknown as RawListener;
        let set = this.listeners.get(event);
        if (!set) {
            set = new Set();
            this.listeners.set(event, set);
        }
        set.add(fn);
        this.socket?.on(event, fn);
    }


    off<T = never>(event: string, callback?: Listener<T>): void {
        if (callback) {
            const fn = callback as unknown as RawListener;
            this.listeners.get(event)?.delete(fn);
            this.socket?.off(event, fn);
        } else {
            this.listeners.delete(event);
            this.socket?.off(event);
        }
    }

    isConnected(): boolean {
        return this.socket?.connected ?? false;
    }
}


export const socketManager = new SocketManager();
