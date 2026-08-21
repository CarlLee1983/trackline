export type Scope = 'issues:read' | 'issues:write' | 'comments:write'
export type ActorContext = {
  userId: string
  kind: 'user' | 'agent'
  scopes: Scope[]
  tokenId?: string
  clientName?: string
}
export const requireScope = (actor: ActorContext, scope: Scope) => {
  if (actor.kind === 'agent' && !actor.scopes.includes(scope))
    throw Object.assign(new Error('此 token 沒有足夠權限'), {
      code: 'FORBIDDEN',
      status: 403,
    })
}
