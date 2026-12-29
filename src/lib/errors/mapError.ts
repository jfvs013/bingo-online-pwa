export type AppErrorType =
  | 'offline'
  | 'timeout'
  | 'limite'
  | 'sessao-expirada'
  | 'sem-permissao'
  | 'regra'
  | 'desconhecido';

type RetryAction = 'tentar-novamente' | 'entrar' | 'aguardar' | 'nenhuma';

export type MappedError =
  | { tipo: 'offline'; mensagem: string; acao: 'tentar-novamente' }
  | { tipo: 'timeout'; mensagem: string; acao: 'tentar-novamente' }
  | {
      tipo: 'limite';
      mensagem: string;
      acao: 'aguardar';
      retryAfterSeconds: number;
    }
  | { tipo: 'sessao-expirada'; mensagem: string; acao: 'entrar' }
  | { tipo: 'sem-permissao'; mensagem: string; acao: 'nenhuma' }
  | { tipo: 'regra'; mensagem: string; acao: 'nenhuma' }
  | { tipo: 'desconhecido'; mensagem: string; acao: 'tentar-novamente' };

interface ErrorDetails {
  code: string;
  message: string;
  name: string;
  status: number | null;
  retryAfter: unknown;
  headers: unknown;
}

const RPC_RULE_MESSAGES: Readonly<Record<string, string>> = {
  card_generation_failed: 'Não foi possível gerar uma cartela única. Tente novamente.',
  card_not_owned: 'Esta cartela não pertence a você ou não é desta rodada.',
  draw_too_soon: 'Aguarde o intervalo mínimo antes do próximo sorteio.',
  invalid_code: 'O código deve ter 6 caracteres válidos.',
  invalid_config: 'A configuração da sala é inválida. Revise os limites e tente novamente.',
  invalid_status_transition: 'Essa mudança de estado não é permitida.',
  mode_disabled: 'Este tipo de BINGO não está habilitado nesta sala.',
  no_numbers_left: 'Todos os números desta modalidade já foram sorteados.',
  no_slot_left: 'Esta rodada já atingiu o limite de vencedores deste tipo.',
  not_host: 'Somente o host pode controlar esta rodada.',
  not_room_member: 'Você não tem mais acesso a esta sala.',
  not_authenticated: 'Sua sessão expirou. Entre novamente para continuar.',
  player_banned: 'Você não pode entrar nesta sala.',
  room_full: 'Esta sala está cheia e não aceita mais jogadores.',
  room_not_found: 'Não encontramos uma sala com esse código.',
  round_finished: 'Esta rodada não está mais aceitando cartelas.',
  round_not_claimable: 'Esta rodada não está aceitando conferências.',
  round_not_current: 'A rodada mudou. Atualize a sala antes de tentar novamente.',
  round_not_playing: 'A rodada não está em andamento.',
  too_many_claims: 'Aguarde alguns segundos antes de conferir novamente.',
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function getErrorDetails(error: unknown): ErrorDetails {
  const record = isRecord(error) ? error : {};
  const response = isRecord(record.response) ? record.response : {};
  return {
    code: typeof record.code === 'string' ? record.code.toLowerCase() : '',
    message: typeof record.message === 'string' ? record.message.trim().toLowerCase() : '',
    name: error instanceof Error ? error.name : '',
    status:
      typeof record.status === 'number'
        ? record.status
        : typeof response.status === 'number'
          ? response.status
          : null,
    retryAfter: record.retryAfter,
    headers: record.headers ?? response.headers,
  };
}

function parseRetryAfter(details: ErrorDetails): number {
  const headers = isRecord(details.headers) ? details.headers : null;
  const headerValue =
    headers && typeof headers.get === 'function'
      ? (headers.get as (name: string) => unknown)('Retry-After')
      : headers?.['Retry-After'] ?? headers?.['retry-after'];
  const raw = details.retryAfter ?? headerValue;
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return Math.max(1, Math.min(300, Math.ceil(raw)));
  }
  if (typeof raw === 'string') {
    const seconds = Number(raw);
    if (Number.isFinite(seconds)) {
      return Math.max(1, Math.min(300, Math.ceil(seconds)));
    }
    const date = Date.parse(raw);
    if (Number.isFinite(date)) {
      return Math.max(1, Math.min(300, Math.ceil((date - Date.now()) / 1000)));
    }
  }
  return 5;
}

export function mapError(error: unknown): MappedError {
  const details = getErrorDetails(error);
  const stableRpcMessage = RPC_RULE_MESSAGES[details.message];
  const code = details.code;

  if (stableRpcMessage) {
    return {
      tipo: 'regra',
      mensagem: stableRpcMessage,
      acao: 'nenhuma',
    };
  }
  if (code === 'p0001') {
    return {
      tipo: 'regra',
      mensagem: 'Esta ação não pode ser concluída neste momento.',
      acao: 'nenhuma',
    };
  }
  if (
    details.name === 'TimeoutError' ||
    code === 'timeout' ||
    code === 'etimedout' ||
    code === '57014'
  ) {
    return {
      tipo: 'timeout',
      mensagem: 'A solicitação demorou mais que o esperado. Tente novamente.',
      acao: 'tentar-novamente',
    };
  }
  if (
    details.status === 429 ||
    code === '429' ||
    code === 'over_email_send_rate_limit'
  ) {
    return {
      tipo: 'limite',
      mensagem: 'Muitas tentativas em pouco tempo. Aguarde antes de tentar novamente.',
      acao: 'aguardar',
      retryAfterSeconds: parseRetryAfter(details),
    };
  }
  if (
    details.status === 401 ||
    code === 'not_authenticated' ||
    code === 'jwt_expired' ||
    code === 'pgrst301' ||
    code === 'invalid_grant'
  ) {
    return {
      tipo: 'sessao-expirada',
      mensagem: 'Sua sessão expirou. Entre novamente para continuar.',
      acao: 'entrar',
    };
  }
  if (
    details.status === 403 ||
    code === '42501' ||
    code === 'insufficient_privilege'
  ) {
    return {
      tipo: 'sem-permissao',
      mensagem: 'Você não tem permissão para realizar esta ação.',
      acao: 'nenhuma',
    };
  }
  if (
    (typeof navigator !== 'undefined' && !navigator.onLine) ||
    error instanceof TypeError ||
    code === 'network_error' ||
    code === 'fetch_error'
  ) {
    return {
      tipo: 'offline',
      mensagem: 'Sem conexão com a internet. Verifique a rede e tente novamente.',
      acao: 'tentar-novamente',
    };
  }
  return {
    tipo: 'desconhecido',
    mensagem: 'Não foi possível concluir a solicitação. Tente novamente.',
    acao: 'tentar-novamente',
  };
}

export function isRetryableErrorType(type: AppErrorType): boolean {
  return type === 'offline' || type === 'timeout';
}

export type ErrorRecoveryAction = RetryAction;
