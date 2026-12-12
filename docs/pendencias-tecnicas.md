# Pendências técnicas (quick wins — item 3)

Registrado em 12/12/2026, a partir da análise em `analise-github.md`.

## Consentimento LGPD para o GA
O Google Analytics só carrega se `NEXT_PUBLIC_GA_ID` estiver definido, mas
ainda não há banner de consentimento de cookies antes do carregamento.
Antes de ativar o GA em produção, implementar consentimento (aceitar/recusar)
e só injetar o script após o aceite, registrando a escolha. A página
`/lgpd` já existe como referência.

## Mascotes pesados (~23 MB de PNG em public/mascots)
Converter para WebP (qualidade ~80, redimensionar para o maior tamanho de
exibição) e atualizar as referências. Não foi feito via API por ser binário
grande; fazer localmente, ex. com `sharp`/`cwebp`, e conferir visualmente
cada tela que usa mascote antes do merge. Idem `public/mangora-logo.png`
(~405 KB) e `public/favicon.png` (~253 KB, sem referência encontrada).

## Dois lockfiles (npm + pnpm)
README e Vercel usam npm, mas existe `pnpm-workspace.yaml` com `allowBuilds`
(sharp/unrs-resolver) e `pnpm-lock.yaml` — evidência de uso de pnpm em algum
fluxo. Por isso o lockfile do pnpm **não** foi removido. Decisão manual:
confirmar onde o pnpm é usado; se não for mais, apagar `pnpm-lock.yaml` e
`pnpm-workspace.yaml` juntos e padronizar em npm.
