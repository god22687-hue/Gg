import Peer, { DataConnection, MediaConnection } from 'peerjs';
import { EmoteKind, PingCategory } from './types';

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
  downed?: boolean;
  downedLeft?: number;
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
  | { kind: 'fuse_box'; boxId: string; powered: boolean }
  | { kind: 'fridge'; fridgeId: string; open: boolean }
  | { kind: 'revive'; targetId: string }
  | { kind: 'emote'; playerId: string; emote: EmoteKind }
  | { kind: 'ping'; id: string; x: number; y: number; z: number; floorIdx: number; category: PingCategory; color: string; senderName: string }
  | { kind: 'roof_door_push'; progress: number; opened: boolean }
  | { kind: 'gorilla_hit'; hp: number }
  | { kind: 'gorilla_dead'; dropX: number; dropZ: number }
  | { kind: 'zombie_spawn' }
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
  onGameStarted: (isDropIn: boolean, selfSlot: number) => void;
  onRemotePoses: (poses: PlayerPosePayload[]) => void;
  onRemoteWorldEvent: (event: WorldSyncEvent) => void;
  onVoiceStateChange?: (micOn: boolean, speakerOn: boolean) => void;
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

  // WebRTC PeerJS Voice Chat across all floors with subtle distance echo
  private localStream: MediaStream | null = null;
  private mediaCalls = new Map<string, MediaConnection>();
  private voiceCtx: AudioContext | null = null;
  private voiceSpeakerGain: GainNode | null = null;
  private voiceNodes = new Map<
    string,
    { src: MediaStreamAudioSourceNode; dry: GainNode; echoSend: GainNode; audioEl: HTMLAudioElement }
  >();
  private micEnabled = false;
  private chatSpeakerEnabled = true;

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

  get selfSlotNumber(): number {
    return this.selfSlot;
  }

  get localMemberName(): string {
    return this.selfName;
  }

  get localMemberColor(): string {
    return PLAYER_COLORS[(this.selfSlot - 1) % PLAYER_COLORS.length];
  }

  get isMicOn(): boolean {
    return this.micEnabled;
  }

  get isChatSpeakerOn(): boolean {
    return this.chatSpeakerEnabled;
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

    peer.on('call', (call) => {
      if (this.disposed) {
        call.close();
        return;
      }
      this.handleIncomingCall(call);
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

    peer.on('call', (call) => {
      if (this.disposed) {
        call.close();
        return;
      }
      this.handleIncomingCall(call);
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
        this.callbacks.onGameStarted(true, this.selfSlot);
        for (const ev of msg.events) {
          this.callbacks.onRemoteWorldEvent(ev);
        }
        this.callAllOtherMembers();
      } else {
        this.callbacks.onStatusChange('lobby');
      }
      return;
    }
    if (msg.type === 'members_update') {
      this.members = msg.members;
      this.callbacks.onMembersChange([...this.members], this.selfId, this.roomCode, false);
      if (this.started && this.micEnabled) {
        this.callAllOtherMembers();
      }
      return;
    }
    if (msg.type === 'start_game') {
      this.started = true;
      this.callbacks.onStatusChange('playing');
      this.callbacks.onGameStarted(false, this.selfSlot);
      this.callAllOtherMembers();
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
    // Ephemeral events shouldn't persist for late joiners
    if (ev.kind === 'emote' || ev.kind === 'ping' || ev.kind === 'revive') return;
    const keyOf = (e: WorldSyncEvent): string =>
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
                  : e.kind === 'fuse_box'
                    ? `fuse_box:${e.boxId}`
                    : e.kind === 'fridge'
                      ? `fridge:${e.fridgeId}`
                      : e.kind;
    const key = keyOf(ev);
    const idx = this.eventLedger.findIndex((e) => keyOf(e) === key);
    if (idx >= 0) this.eventLedger[idx] = ev;
    else this.eventLedger.push(ev);
  }

  startGameForAll(): void {
    if (!this.isHost) return;
    this.started = true;
    this.eventLedger = [];
    this.callbacks.onStatusChange('playing');
    this.broadcastToClients({ type: 'start_game' });
    this.callbacks.onGameStarted(false, this.selfSlot);
    this.callAllOtherMembers();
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

  // === REAL WEBRTC PEERJS VOICE CHAT (All Floors + Subtle Distance Echo) ===
  private ensureVoiceContext(): AudioContext | null {
    if (!this.voiceCtx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.voiceCtx = new AudioCtx();
      this.voiceSpeakerGain = this.voiceCtx.createGain();
      this.voiceSpeakerGain.gain.value = this.chatSpeakerEnabled ? 1.0 : 0.0;
      this.voiceSpeakerGain.connect(this.voiceCtx.destination);
    }
    if (this.voiceCtx.state === 'suspended') {
      this.voiceCtx.resume().catch(() => {});
    }
    return this.voiceCtx;
  }

  async setMicEnabled(enabled: boolean): Promise<boolean> {
    if (!enabled) {
      this.micEnabled = false;
      if (this.localStream) {
        this.localStream.getAudioTracks().forEach((t) => (t.enabled = false));
      }
      this.callbacks.onVoiceStateChange?.(false, this.chatSpeakerEnabled);
      return false;
    }

    try {
      if (!this.localStream) {
        if (!navigator.mediaDevices?.getUserMedia) return false;
        this.localStream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
          video: false,
        });
      }
      this.localStream.getAudioTracks().forEach((t) => (t.enabled = true));
      this.micEnabled = true;
      this.ensureVoiceContext();
      this.callAllOtherMembers();
      this.callbacks.onVoiceStateChange?.(true, this.chatSpeakerEnabled);
      return true;
    } catch {
      this.micEnabled = false;
      this.callbacks.onVoiceStateChange?.(false, this.chatSpeakerEnabled);
      return false;
    }
  }

  setChatSpeakerEnabled(enabled: boolean): void {
    this.chatSpeakerEnabled = enabled;
    if (this.voiceCtx && this.voiceSpeakerGain) {
      this.voiceSpeakerGain.gain.setTargetAtTime(enabled ? 1.0 : 0.0, this.voiceCtx.currentTime, 0.04);
    }
    this.callbacks.onVoiceStateChange?.(this.micEnabled, this.chatSpeakerEnabled);
  }

  updateVoiceDistances(distances: Map<string, number>): void {
    if (!this.voiceCtx) return;
    const now = this.voiceCtx.currentTime;
    this.voiceNodes.forEach((node, peerId) => {
      const dist = distances.get(peerId) ?? 0;
      // Audible clearly across EVERY floor; distance only adds subtle corridor echo & gentle attenuation!
      const far = Math.max(0, Math.min(1, (dist - 4) / 22));
      const dryVol = 1.0 - far * 0.28; // minimum 72% clarity even far away
      const echoVol = far * 0.22; // subtle distant echo
      node.dry.gain.setTargetAtTime(dryVol, now, 0.12);
      node.echoSend.gain.setTargetAtTime(echoVol, now, 0.12);
    });
  }

  private callAllOtherMembers(): void {
    if (!this.peer || !this.localStream || this.disposed) return;
    for (const m of this.members) {
      if (m.id === this.selfId) continue;
      if (this.mediaCalls.has(m.id)) continue;
      try {
        const call = this.peer.call(m.id, this.localStream);
        if (call) this.attachMediaCall(call);
      } catch {
        // ignore transient media call errors
      }
    }
  }

  private handleIncomingCall(call: MediaConnection): void {
    try {
      call.answer(this.localStream ?? undefined);
      this.attachMediaCall(call);
    } catch {
      // ignore
    }
  }

  private attachMediaCall(call: MediaConnection): void {
    const peerId = call.peer;
    this.mediaCalls.set(peerId, call);
    call.on('stream', (stream) => {
      if (this.disposed) return;
      this.attachRemoteAudioStream(peerId, stream);
    });
    const cleanup = () => {
      this.mediaCalls.delete(peerId);
      const n = this.voiceNodes.get(peerId);
      if (n) {
        try {
          n.src.disconnect();
          n.dry.disconnect();
          n.echoSend.disconnect();
          n.audioEl.pause();
          n.audioEl.srcObject = null;
        } catch {
          // ignore
        }
        this.voiceNodes.delete(peerId);
      }
    };
    call.on('close', cleanup);
    call.on('error', cleanup);
  }

  private attachRemoteAudioStream(peerId: string, stream: MediaStream): void {
    const ctx = this.ensureVoiceContext();
    if (!ctx || !this.voiceSpeakerGain) return;
    const prev = this.voiceNodes.get(peerId);
    if (prev) {
      try {
        prev.src.disconnect();
        prev.dry.disconnect();
        prev.echoSend.disconnect();
      } catch {
        // ignore
      }
    }
    // Hidden muted audio element keeps Chrome WebRTC audio pipeline flowing reliably
    const audioEl = new Audio();
    audioEl.srcObject = stream;
    audioEl.muted = true;
    audioEl.play().catch(() => {});

    const src = ctx.createMediaStreamSource(stream);
    const dry = ctx.createGain();
    dry.gain.value = 1.0;

    // Subtle distance echo chain
    const echoSend = ctx.createGain();
    echoSend.gain.value = 0.0;
    const delay = ctx.createDelay(0.5);
    delay.delayTime.value = 0.19;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.25;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1800;

    src.connect(dry);
    dry.connect(this.voiceSpeakerGain);

    src.connect(echoSend);
    echoSend.connect(delay);
    delay.connect(lp);
    lp.connect(feedback);
    feedback.connect(delay);
    lp.connect(this.voiceSpeakerGain);

    this.voiceNodes.set(peerId, { src, dry, echoSend, audioEl });
  }

  private cleanupVoice(): void {
    this.mediaCalls.forEach((c) => {
      try {
        c.close();
      } catch {
        // ignore
      }
    });
    this.mediaCalls.clear();
    this.voiceNodes.forEach((n) => {
      try {
        n.src.disconnect();
        n.dry.disconnect();
        n.echoSend.disconnect();
        n.audioEl.pause();
        n.audioEl.srcObject = null;
      } catch {
        // ignore
      }
    });
    this.voiceNodes.clear();
    if (this.localStream) {
      this.localStream.getTracks().forEach((t) => t.stop());
      this.localStream = null;
    }
    this.micEnabled = false;
  }

  leaveRoom(notifyIdle = true): void {
    this.cleanupVoice();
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
    if (this.voiceCtx) {
      this.voiceCtx.close().catch(() => {});
      this.voiceCtx = null;
    }
  }
}
