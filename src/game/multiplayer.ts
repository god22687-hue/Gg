import Peer, { DataConnection } from 'peerjs';

export const MAX_MP_PLAYERS = 5;
export const MP_ROOM_PREFIX = 'lastward-room-';

export const PLAYER_COLORS = [
  '#4ad0b2', // Player 1 (Host) - Teal
  '#e8b25a', // Player 2 - Amber
  '#e06e6e', // Player 3 - Crimson
  '#6ea8e8', // Player 4 - Slate Blue
  '#a6cc72', // Player 5 - Olive
];

export interface PlayerPosePayload {
  id: string;
  slot: number; // 1..5
  name: string;
  color: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  floorIdx: number;
  crouching: boolean;
  flashlightOn: boolean;
  hiding: boolean;
}

export interface MultiplayerMember {
  id: string;
  slot: number;
  name: string;
  color: string;
  isHost: boolean;
}

export type WorldSyncEvent =
  | { kind: 'door'; doorId: string; unlocked: boolean; open: boolean; lockType?: string; planksRemoved?: boolean }
  | { kind: 'container'; containerId: string; open: boolean }
  | { kind: 'item_pickup'; uid: string }
  | { kind: 'panel'; panelId: string; open: boolean }
  | { kind: 'car'; partId: string; unlocked: boolean; open: boolean; broken: boolean }
  | { kind: 'generator'; running: boolean; hasGear: boolean; hasBattery: boolean }
  | { kind: 'gate'; planksRemoved: boolean; chainCut: boolean; elecDisabled: boolean; padlockRemoved: boolean; open: boolean }
  | { kind: 'faucet'; faucetId: string; running: boolean }
  | { kind: 'escaped' };

type WireMessage =
  | { type: 'join_req'; name: string }
  | { type: 'join_ack'; member: MultiplayerMember; members: MultiplayerMember[]; started: boolean; events: WorldSyncEvent[] }
  | { type: 'join_reject'; reason: 'full' | 'invalid' }
  | { type: 'members_update'; members: MultiplayerMember[] }
  | { type: 'start_game' }
  | { type: 'pose'; pose: PlayerPosePayload }
  | { type: 'poses_batch'; poses: PlayerPosePayload[] }
  | { type: 'world_event'; event: WorldSyncEvent; senderId: string };

export interface MultiplayerCallbacks {
  onStatusChange: (status: 'idle' | 'creating' | 'joining' | 'lobby' | 'playing' | 'error', error?: string) => void;
  onMembersChange: (members: MultiplayerMember[], selfId: string, roomCode: string, isHost: boolean) => void;
  onGameStarted: () => void;
  onRemotePoses: (poses: PlayerPosePayload[]) => void;
  onRemoteWorldEvent: (event: WorldSyncEvent) => void;
}

function generateRoomCode(): string {
  return String(Math.floor(100 + Math.random() * 900));
}

/**
 * Real PeerJS Cloud P2P Multiplayer Manager (2–5 players, 3-digit room code).
 * - Room ID format: `lastward-room-XXX` (e.g., `lastward-room-482`).
 * - Host acts as authoritative relay & maintains the member list and world-event ledger for late/reconnect sync.
 * - Zero fake bots or simulated peers.
 */
export class MultiplayerManager {
  private peer: Peer | null = null;
  private isHost = false;
  private roomCode = '';
  private selfId = '';
  private selfSlot = 1;
  private selfName = 'لاعب 1';
  private started = false;
  private members: MultiplayerMember[] = [];
  private hostConns = new Map<string, DataConnection>();
  private clientConn: DataConnection | null = null;
  private latestPoses = new Map<string, PlayerPosePayload>();
  private eventLedger: WorldSyncEvent[] = [];
  private relayTimer: number | null = null;
  private disposed = false;
  private readonly callbacks: MultiplayerCallbacks;

  constructor(callbacks: MultiplayerCallbacks) {
    this.callbacks = callbacks;
  }

  get active(): boolean {
    return this.peer !== null && !this.disposed && (this.isHost || this.clientConn !== null);
  }

  get roleIsHost(): boolean {
    return this.isHost;
  }

  get currentRoomCode(): string {
    return this.roomCode;
  }

  get currentMembers(): MultiplayerMember[] {
    return this.members;
  }

  get localMemberId(): string {
    return this.selfId;
  }

  private getPeerConfig() {
    return {
      debug: 0,
      config: {
        iceServers: [
          { urls: 'stun:stun.l.google.com:19302' },
          { urls: 'stun:stun1.l.google.com:19302' },
        ],
      },
    };
  }

  createRoom(displayName: string, attempt = 0): void {
    this.leaveRoom(false);
    this.disposed = false;
    this.isHost = true;
    this.started = false;
    this.eventLedger = [];
    this.latestPoses.clear();
    const code = generateRoomCode();
    this.roomCode = code;
    const peerId = `${MP_ROOM_PREFIX}${code}`;
    this.callbacks.onStatusChange('creating');

    const peer = new Peer(peerId, this.getPeerConfig());
    this.peer = peer;

    peer.on('open', (id) => {
      if (this.disposed || this.peer !== peer) return;
      this.selfId = id;
      this.selfSlot = 1;
      this.selfName = displayName.trim() || 'لاعب 1';
      this.members = [
        {
          id,
          slot: 1,
          name: this.selfName,
          color: PLAYER_COLORS[0],
          isHost: true,
        },
      ];
      this.callbacks.onStatusChange('lobby');
      this.callbacks.onMembersChange([...this.members], this.selfId, this.roomCode, true);
      this.startHostRelay();
    });

    peer.on('connection', (conn) => {
      if (this.disposed) {
        conn.close();
        return;
      }
      this.handleIncomingClient(conn);
    });

    peer.on('error', (err) => {
      if (this.disposed || this.peer !== peer) return;
      if (err.type === 'unavailable-id' && attempt < 4) {
        this.createRoom(displayName, attempt + 1);
        return;
      }
      this.callbacks.onStatusChange('error', err.type === 'unavailable-id' ? 'code_busy' : 'network');
    });
  }

  joinRoom(rawCode: string, displayName: string): void {
    const code = rawCode.replace(/\D/g, '').slice(0, 3);
    if (code.length !== 3) {
      this.callbacks.onStatusChange('error', 'invalid_code');
      return;
    }

    this.leaveRoom(false);
    this.disposed = false;
    this.isHost = false;
    this.started = false;
    this.roomCode = code;
    this.latestPoses.clear();
    this.callbacks.onStatusChange('joining');

    const peer = new Peer(this.getPeerConfig());
    this.peer = peer;

    peer.on('open', (id) => {
      if (this.disposed || this.peer !== peer) return;
      this.selfId = id;
      const targetId = `${MP_ROOM_PREFIX}${code}`;
      const conn = peer.connect(targetId, { reliable: true });
      this.clientConn = conn;

      conn.on('open', () => {
        if (this.disposed || this.clientConn !== conn) return;
        const msg: WireMessage = { type: 'join_req', name: displayName.trim() };
        conn.send(msg);
      });

      conn.on('data', (data) => {
        if (this.disposed) return;
        this.handleClientData(data as WireMessage);
      });

      conn.on('close', () => {
        if (this.disposed || this.clientConn !== conn) return;
        this.callbacks.onStatusChange('error', 'host_left');
      });

      conn.on('error', () => {
        if (this.disposed || this.clientConn !== conn) return;
        this.callbacks.onStatusChange('error', 'not_found');
      });
    });

    peer.on('error', (err) => {
      if (this.disposed || this.peer !== peer) return;
      this.callbacks.onStatusChange('error', err.type === 'peer-unavailable' ? 'not_found' : 'network');
    });
  }

  private handleIncomingClient(conn: DataConnection): void {
    conn.on('data', (raw) => {
      if (this.disposed) return;
      const msg = raw as WireMessage;
      if (!msg || typeof msg !== 'object') return;

      if (msg.type === 'join_req') {
        if (this.members.length >= MAX_MP_PLAYERS) {
          conn.send({ type: 'join_reject', reason: 'full' } satisfies WireMessage);
          setTimeout(() => conn.close(), 200);
          return;
        }
        if (this.hostConns.has(conn.peer)) return;

        // Assign lowest free slot between 2 and 5
        const used = new Set(this.members.map((m) => m.slot));
        let slot = 2;
        while (used.has(slot) && slot <= MAX_MP_PLAYERS) slot++;
        const member: MultiplayerMember = {
          id: conn.peer,
          slot,
          name: msg.name?.trim() || `لاعب ${slot}`,
          color: PLAYER_COLORS[(slot - 1) % PLAYER_COLORS.length],
          isHost: false,
        };
        this.hostConns.set(conn.peer, conn);
        this.members.push(member);
        this.members.sort((a, b) => a.slot - b.slot);

        conn.send({
          type: 'join_ack',
          member,
          members: [...this.members],
          started: this.started,
          events: this.eventLedger,
        } satisfies WireMessage);

        this.broadcastToClients({ type: 'members_update', members: [...this.members] });
        this.callbacks.onMembersChange([...this.members], this.selfId, this.roomCode, true);
        return;
      }

      if (msg.type === 'pose') {
        this.latestPoses.set(conn.peer, { ...msg.pose, id: conn.peer });
        return;
      }

      if (msg.type === 'world_event') {
        this.recordLedgerEvent(msg.event);
        this.callbacks.onRemoteWorldEvent(msg.event);
        // Relay to all other clients (exclude sender)
        this.broadcastToClients(msg, conn.peer);
      }
    });

    const cleanup = () => {
      if (!this.hostConns.has(conn.peer)) return;
      this.hostConns.delete(conn.peer);
      this.latestPoses.delete(conn.peer);
      this.members = this.members.filter((m) => m.id !== conn.peer);
      this.broadcastToClients({ type: 'members_update', members: [...this.members] });
      this.callbacks.onMembersChange([...this.members], this.selfId, this.roomCode, true);
      this.emitOtherPosesToHost();
    };
    conn.on('close', cleanup);
    conn.on('error', cleanup);
  }

  private handleClientData(msg: WireMessage): void {
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'join_reject') {
      this.callbacks.onStatusChange('error', msg.reason === 'full' ? 'room_full' : 'invalid_code');
      this.leaveRoom(false);
      return;
    }
    if (msg.type === 'join_ack') {
      this.selfSlot = msg.member.slot;
      this.selfName = msg.member.name;
      this.members = msg.members;
      this.callbacks.onMembersChange([...this.members], this.selfId, this.roomCode, false);
      if (msg.started) {
        this.started = true;
        this.callbacks.onStatusChange('playing');
        this.callbacks.onGameStarted();
        for (const ev of msg.events) {
          this.callbacks.onRemoteWorldEvent(ev);
        }
      } else {
        this.callbacks.onStatusChange('lobby');
      }
      return;
    }
    if (msg.type === 'members_update') {
      this.members = msg.members;
      this.callbacks.onMembersChange([...this.members], this.selfId, this.roomCode, false);
      return;
    }
    if (msg.type === 'start_game') {
      this.started = true;
      this.callbacks.onStatusChange('playing');
      this.callbacks.onGameStarted();
      return;
    }
    if (msg.type === 'poses_batch') {
      const others = msg.poses.filter((p) => p.id !== this.selfId);
      this.callbacks.onRemotePoses(others);
      return;
    }
    if (msg.type === 'world_event') {
      if (msg.senderId === this.selfId) return;
      this.callbacks.onRemoteWorldEvent(msg.event);
    }
  }

  private startHostRelay(): void {
    if (this.relayTimer !== null) window.clearInterval(this.relayTimer);
    this.relayTimer = window.setInterval(() => {
      if (!this.isHost || this.disposed) return;
      const batch = Array.from(this.latestPoses.values());
      if (batch.length > 0 && this.hostConns.size > 0) {
        this.broadcastToClients({ type: 'poses_batch', poses: batch });
      }
      this.emitOtherPosesToHost();
    }, 66); // ~15 Hz smooth low-bandwidth sync
  }

  private emitOtherPosesToHost(): void {
    const others: PlayerPosePayload[] = [];
    this.latestPoses.forEach((p, id) => {
      if (id !== this.selfId) others.push(p);
    });
    this.callbacks.onRemotePoses(others);
  }

  private broadcastToClients(msg: WireMessage, excludeId?: string): void {
    this.hostConns.forEach((conn, id) => {
      if (excludeId && id === excludeId) return;
      if (conn.open) {
        try {
          conn.send(msg);
        } catch {
          // ignore transient send error
        }
      }
    });
  }

  private recordLedgerEvent(ev: WorldSyncEvent): void {
    // Keep compact idempotent latest state per target ID so late joiners stay synchronized
    const key =
      ev.kind === 'door'
        ? `door:${ev.doorId}`
        : ev.kind === 'container'
          ? `container:${ev.containerId}`
          : ev.kind === 'item_pickup'
            ? `item:${ev.uid}`
            : ev.kind === 'panel'
              ? `panel:${ev.panelId}`
              : ev.kind === 'car'
                ? `car:${ev.partId}`
                : ev.kind === 'faucet'
                  ? `faucet:${ev.faucetId}`
                  : ev.kind;
    const idx = this.eventLedger.findIndex((e) => {
      const ek =
        e.kind === 'door'
          ? `door:${e.doorId}`
          : e.kind === 'container'
            ? `container:${e.containerId}`
            : e.kind === 'item_pickup'
              ? `item:${e.uid}`
              : e.kind === 'panel'
                ? `panel:${e.panelId}`
                : e.kind === 'car'
                  ? `car:${e.partId}`
                  : e.kind === 'faucet'
                    ? `faucet:${e.faucetId}`
                    : e.kind;
      return ek === key;
    });
    if (idx >= 0) this.eventLedger[idx] = ev;
    else this.eventLedger.push(ev);
  }

  startGameForAll(): void {
    if (!this.isHost) return;
    this.started = true;
    this.eventLedger = [];
    this.callbacks.onStatusChange('playing');
    this.broadcastToClients({ type: 'start_game' });
    this.callbacks.onGameStarted();
  }

  sendLocalPose(partial: Omit<PlayerPosePayload, 'id' | 'slot' | 'name' | 'color'>): void {
    if (!this.active || !this.selfId) return;
    const pose: PlayerPosePayload = {
      id: this.selfId,
      slot: this.selfSlot,
      name: this.selfName,
      color: PLAYER_COLORS[(this.selfSlot - 1) % PLAYER_COLORS.length],
      ...partial,
    };
    if (this.isHost) {
      this.latestPoses.set(this.selfId, pose);
    } else if (this.clientConn && this.clientConn.open) {
      try {
        this.clientConn.send({ type: 'pose', pose } satisfies WireMessage);
      } catch {
        // ignore
      }
    }
  }

  sendWorldEvent(event: WorldSyncEvent): void {
    if (!this.active || !this.selfId) return;
    const wire: WireMessage = { type: 'world_event', event, senderId: this.selfId };
    if (this.isHost) {
      this.recordLedgerEvent(event);
      this.broadcastToClients(wire);
    } else if (this.clientConn && this.clientConn.open) {
      try {
        this.clientConn.send(wire);
      } catch {
        // ignore
      }
    }
  }

  leaveRoom(notifyIdle = true): void {
    if (this.relayTimer !== null) {
      window.clearInterval(this.relayTimer);
      this.relayTimer = null;
    }
    this.hostConns.forEach((c) => {
      try {
        c.close();
      } catch {
        // ignore
      }
    });
    this.hostConns.clear();
    if (this.clientConn) {
      try {
        this.clientConn.close();
      } catch {
        // ignore
      }
      this.clientConn = null;
    }
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // ignore
      }
      this.peer = null;
    }
    this.members = [];
    this.latestPoses.clear();
    this.eventLedger = [];
    this.roomCode = '';
    this.selfId = '';
    this.started = false;
    this.isHost = false;
    if (notifyIdle) {
      this.callbacks.onMembersChange([], '', '', false);
      this.callbacks.onStatusChange('idle');
    }
  }

  dispose(): void {
    this.disposed = true;
    this.leaveRoom(false);
  }
}
