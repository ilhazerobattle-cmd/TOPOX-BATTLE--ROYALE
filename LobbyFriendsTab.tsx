import { useState } from 'react';
import {
  Check,
  Copy,
  Crown,
  LogOut,
  Send,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { OnlinePlayerInfo, SquadInvite, SquadState } from './protocol.ts';
import { sanitizeUid, type FriendEntry } from './socialStorage.ts';

interface LobbyFriendsTabProps {
  selfUid: string;
  selfName: string;
  friends: FriendEntry[];
  onlinePlayers: OnlinePlayerInfo[];
  squad: SquadState | null;
  incomingInvites: SquadInvite[];
  feedback: { kind: 'info' | 'error'; text: string } | null;
  connected: boolean;
  onAddFriend: (uid: string, name?: string) => void;
  onRemoveFriend: (uid: string) => void;
  onInvitePlayer: (targetUid: string) => void;
  onRespondInvite: (inviteId: string, accept: boolean) => void;
  onLeaveSquad: () => void;
  onKickMember: (targetUid: string) => void;
  onToggleReady: (ready: boolean) => void;
}

export function LobbyFriendsTab({
  selfUid,
  selfName,
  friends,
  onlinePlayers,
  squad,
  incomingInvites,
  feedback,
  connected,
  onAddFriend,
  onRemoveFriend,
  onInvitePlayer,
  onRespondInvite,
  onLeaveSquad,
  onKickMember,
  onToggleReady,
}: LobbyFriendsTabProps) {
  const [friendCodeInput, setFriendCodeInput] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);

  const onlineMap = new Map<string, OnlinePlayerInfo>();
  for (const p of onlinePlayers) {
    onlineMap.set(p.uid, p);
  }

  const friendUidSet = new Set(friends.map((f) => f.uid));
  const squadMemberSet = new Set((squad?.members || []).map((m) => m.uid));
  const mySquadMember = squad?.members.find((m) => m.uid === selfUid);
  const amLeader = squad ? squad.leaderUid === selfUid : false;
  const squadFull = (squad?.members.length ?? 0) >= 4;

  const handleCopyUid = () => {
    navigator.clipboard?.writeText(selfUid).catch(() => {});
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  const handleManualAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = friendCodeInput.trim();
    if (!raw) return;

    // Allow adding either by exact code (OP-XXXX) or matching an online player's name
    const cleanCode = sanitizeUid(raw);
    const byName = onlinePlayers.find(
      (p) => p.name.toLowerCase() === raw.toLowerCase()
    );
    const byCode = onlineMap.get(cleanCode);

    if (byName) {
      onAddFriend(byName.uid, byName.name);
      setFriendCodeInput('');
    } else if (byCode) {
      onAddFriend(byCode.uid, byCode.name);
      setFriendCodeInput('');
    } else if (cleanCode.length >= 4 && cleanCode !== selfUid) {
      onAddFriend(cleanCode, cleanCode);
      setFriendCodeInput('');
    }
  };

  return (
    <div className="space-y-3">
      {/* Header: Operator Code + Connection */}
      <div className="flex items-center justify-between gap-2 rounded-xl border border-white/12 bg-[#121820] px-3 py-2">
        <div className="min-w-0">
          <div className="text-[11px] text-slate-400">
            Seu Código de Amigo · {connected ? 'Servidor Online' : 'Conectando...'}
          </div>
          <div className="flex items-center gap-2 mt-0.5">
            <span className="font-mono-hud text-sm font-bold text-amber-300 tracking-wide">
              {selfUid}
            </span>
            <span className="text-xs text-slate-300 truncate">({selfName || 'Operador'})</span>
          </div>
        </div>
        <button
          type="button"
          onClick={handleCopyUid}
          className="flex shrink-0 items-center gap-1 rounded-lg border border-white/15 bg-[#0b1018] px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-amber-400/50 cursor-pointer whitespace-nowrap"
        >
          {copiedCode ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5 text-amber-400" />}
          <span>{copiedCode ? 'Copiado' : 'Copiar'}</span>
        </button>
      </div>

      {/* Live Feedback */}
      {feedback && (
        <div
          className={`rounded-lg border px-3 py-2 text-[11px] font-medium ${
            feedback.kind === 'error'
              ? 'border-rose-400/50 bg-rose-500/15 text-rose-200'
              : 'border-sky-400/50 bg-sky-500/15 text-sky-200'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Incoming Squad Invites */}
      {incomingInvites.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold text-amber-300">
            Convites de Esquadrão ({incomingInvites.length})
          </div>
          {incomingInvites.map((inv) => (
            <div
              key={inv.id}
              className="flex items-center justify-between gap-2 rounded-xl border border-amber-400/55 bg-amber-500/10 px-3 py-2"
            >
              <div className="min-w-0">
                <div className="truncate text-xs font-bold text-white">{inv.fromName}</div>
                <div className="text-[10px] text-slate-300 font-mono-hud">
                  Sala {inv.roomId} · {inv.memberCount}/4 jogadores
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onRespondInvite(inv.id, true)}
                  className="flex items-center gap-1 rounded-lg bg-emerald-500 px-2.5 py-1.5 text-[11px] font-bold text-slate-950 hover:bg-emerald-400 cursor-pointer"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>Aceitar</span>
                </button>
                <button
                  type="button"
                  onClick={() => onRespondInvite(inv.id, false)}
                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/15 bg-[#121820] text-slate-300 hover:text-rose-300 cursor-pointer"
                  title="Recusar"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Active Squad Section */}
      <div className="rounded-xl border border-white/12 bg-[#121820] p-3 space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Users className="h-4 w-4 text-amber-400" />
            <span className="text-xs font-bold text-white">
              Esquadrão ({squad ? squad.members.length : 1}/4)
            </span>
          </div>
          {squad && (
            <div className="flex items-center gap-1.5">
              <span className="font-mono-hud text-[10px] text-sky-300">
                Sala {squad.roomId}
              </span>
              <button
                type="button"
                onClick={onLeaveSquad}
                className="flex items-center gap-1 rounded-md border border-rose-400/35 bg-rose-500/10 px-2 py-1 text-[10px] font-semibold text-rose-300 hover:bg-rose-500/20 cursor-pointer"
              >
                <LogOut className="h-3 w-3" />
                <span>Sair</span>
              </button>
            </div>
          )}
        </div>

        {squad ? (
          <div className="space-y-1.5">
            {squad.members.map((m) => (
              <div
                key={m.uid}
                className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#0b1018] px-2.5 py-1.5"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <div
                    className="h-6 w-6 shrink-0 rounded-md border border-white/25"
                    style={{
                      background: `linear-gradient(135deg, ${m.helmetColor} 50%, ${m.suitColor} 50%)`,
                    }}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1 text-xs font-semibold text-white truncate">
                      <span className="truncate">{m.name}</span>
                      {m.isLeader && (
                        <Crown className="h-3 w-3 text-amber-400 shrink-0" aria-label="Líder" />
                      )}
                    </div>
                    <div className="font-mono-hud text-[10px] text-slate-400">
                      {m.uid} ·{' '}
                      <span className={m.ready ? 'text-emerald-400 font-semibold' : 'text-amber-300'}>
                        {m.isLeader ? 'Líder' : m.ready ? 'Pronto' : 'Aguardando'}
                      </span>
                    </div>
                  </div>
                </div>

                {amLeader && m.uid !== selfUid && (
                  <button
                    type="button"
                    onClick={() => onKickMember(m.uid)}
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-white/10 text-slate-400 hover:border-rose-400/50 hover:text-rose-300 cursor-pointer"
                    title="Remover do Esquadrão"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}

            {!amLeader && mySquadMember && (
              <button
                type="button"
                onClick={() => onToggleReady(!mySquadMember.ready)}
                className={`w-full rounded-lg py-2 text-xs font-bold transition-colors cursor-pointer ${
                  mySquadMember.ready
                    ? 'border border-emerald-400/50 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                    : 'bg-sky-500 text-slate-950 hover:bg-sky-400'
                }`}
              >
                {mySquadMember.ready ? 'Pronto (Clique para Cancelar)' : 'Marcar como Pronto'}
              </button>
            )}
          </div>
        ) : (
          <p className="text-[11px] text-slate-400 leading-relaxed">
            Você está solo. Convide amigos ou jogadores online abaixo para montar um esquadrão de até 4 jogadores antes da partida.
          </p>
        )}
      </div>

      {/* Add Friend by Code or Nickname */}
      <form onSubmit={handleManualAdd} className="flex items-center gap-1.5">
        <input
          type="text"
          maxLength={18}
          value={friendCodeInput}
          onChange={(e) => setFriendCodeInput(e.target.value)}
          placeholder="Código (OP-XXXX) ou Nick..."
          className="flex-1 min-w-0 rounded-lg border border-white/15 bg-[#121820] px-2.5 py-2 text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
        />
        <button
          type="submit"
          className="flex shrink-0 items-center gap-1 rounded-lg bg-sky-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-sky-400 cursor-pointer whitespace-nowrap"
        >
          <UserPlus className="h-3.5 w-3.5" />
          <span>Adicionar</span>
        </button>
      </form>

      {/* Saved Friends List */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px] font-semibold text-slate-300">
          <span>Meus Amigos ({friends.length})</span>
          <span className="text-[10px] text-slate-400">
            {friends.filter((f) => onlineMap.has(f.uid)).length} online
          </span>
        </div>

        {friends.length === 0 ? (
          <div className="rounded-xl border border-white/10 bg-[#121820]/70 px-3 py-2.5 text-[11px] text-slate-400">
            Nenhum amigo salvo ainda. Adicione pelo código acima ou clique em + Amigo nos jogadores online.
          </div>
        ) : (
          <div className="space-y-1.5">
            {friends.map((friend) => {
              const live = onlineMap.get(friend.uid);
              const inMySquad = squadMemberSet.has(friend.uid);
              const canInvite = Boolean(live && live.status === 'lobby' && !inMySquad && !squadFull);
              const displayName = live ? live.name : friend.name;

              return (
                <div
                  key={friend.uid}
                  className="flex items-center justify-between gap-2 rounded-xl border border-white/12 bg-[#121820] px-2.5 py-2"
                >
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold text-white">{displayName}</div>
                    <div className="font-mono-hud text-[10px] text-slate-400">
                      {friend.uid} ·{' '}
                      {live ? (
                        live.status === 'lobby' ? (
                          <span className="text-emerald-400 font-semibold">Online no Lobby</span>
                        ) : (
                          <span className="text-amber-300">Em Partida</span>
                        )
                      ) : (
                        <span>Offline</span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {inMySquad ? (
                      <span className="flex items-center gap-1 rounded-md border border-emerald-400/40 bg-emerald-500/15 px-2 py-1 text-[10px] font-semibold text-emerald-300">
                        <UserCheck className="h-3 w-3" />
                        No Squad
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={!canInvite}
                        onClick={() => onInvitePlayer(friend.uid)}
                        className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition-colors whitespace-nowrap ${
                          canInvite
                            ? 'bg-amber-500 text-slate-950 hover:bg-amber-400 cursor-pointer'
                            : 'bg-slate-800 text-slate-500 border border-white/10 cursor-not-allowed'
                        }`}
                      >
                        <Send className="h-3 w-3" />
                        <span>Convidar</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onRemoveFriend(friend.uid)}
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/12 bg-[#0b1018] text-slate-400 hover:border-rose-400/50 hover:text-rose-300 cursor-pointer"
                      title="Remover Amigo"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Live Online Players in Lobby */}
      <div className="space-y-1.5">
        <div className="text-[11px] font-semibold text-slate-300">
          Jogadores Online Agora ({onlinePlayers.length})
        </div>
        {onlinePlayers.length === 0 ? (
          <div className="rounded-xl border border-white/10 bg-[#121820]/70 px-3 py-2.5 text-[11px] text-slate-400">
            Nenhum outro jogador online neste momento. Abra outra aba ou envie seu código{' '}
            <span className="font-mono-hud text-amber-300">{selfUid}</span> para jogar em esquadrão!
          </div>
        ) : (
          <div className="space-y-1.5">
            {onlinePlayers.map((p) => {
              const isFriend = friendUidSet.has(p.uid);
              const inMySquad = squadMemberSet.has(p.uid);
              const canInvite = p.status === 'lobby' && !inMySquad && !squadFull;

              return (
                <div
                  key={p.uid}
                  className="flex items-center justify-between gap-2 rounded-xl border border-white/12 bg-[#121820] px-2.5 py-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div
                      className="h-7 w-7 shrink-0 rounded-md border border-white/25"
                      style={{
                        background: `linear-gradient(135deg, ${p.helmetColor} 50%, ${p.suitColor} 50%)`,
                      }}
                    />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-white">{p.name}</div>
                      <div className="font-mono-hud text-[10px] text-slate-400">
                        {p.uid} ·{' '}
                        <span className={p.status === 'lobby' ? 'text-emerald-400' : 'text-amber-300'}>
                          {p.status === 'lobby' ? 'No Lobby' : 'Em Partida'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {!isFriend && (
                      <button
                        type="button"
                        onClick={() => onAddFriend(p.uid, p.name)}
                        className="flex items-center gap-1 rounded-lg border border-sky-400/45 bg-sky-500/15 px-2 py-1.5 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/25 cursor-pointer whitespace-nowrap"
                        title="Adicionar à Lista de Amigos"
                      >
                        <UserPlus className="h-3 w-3" />
                        <span>Amigo</span>
                      </button>
                    )}

                    {inMySquad ? (
                      <span className="rounded-md border border-emerald-400/40 bg-emerald-500/15 px-2 py-1 text-[10px] font-semibold text-emerald-300">
                        No Squad
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={!canInvite}
                        onClick={() => onInvitePlayer(p.uid)}
                        className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition-colors whitespace-nowrap ${
                          canInvite
                            ? 'bg-amber-500 text-slate-950 hover:bg-amber-400 cursor-pointer'
                            : 'bg-slate-800 text-slate-500 border border-white/10 cursor-not-allowed'
                        }`}
                      >
                        <Send className="h-3 w-3" />
                        <span>Convidar</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
