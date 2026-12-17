# Atualização de dependências — 11/12/2026

Base: `deff28550e5fee9a62355a2ce41597885832f9e3`.

## Versões atualizadas

| Pacote | Antes | Depois | Origem |
| --- | --- | --- | --- |
| `mysql2` | 3.24.4 | 3.26.6 | Prisma CLI |
| `effect` | 3.20.0 | 3.22.6 | `prisma → @prisma/config` |
| `js-yaml` | 4.3.2 | 4.3.3 | Ferramentas ESLint |
| `flatted` | 3.4.4 | 3.6.1 | Ferramentas ESLint |
| `zod` | 4.6.5 | 4.6.7 | `eslint-plugin-react-hooks` |
| `typescript-eslint` | 8.71.0 | 8.75.0 | `eslint-config-next` |
| `minimatch` do parser TypeScript | 10.2.6 | 11.0.12 | `@typescript-eslint/typescript-estree` atualizado |

O Prisma continua na versão estável 7.10.1. O código da aplicação e o schema do banco não foram alterados.

## Motivo dos overrides

O Prisma 7.10.1 fixa `mysql2` em 3.24.4, e o `@prisma/config` 7.10.1 fixa `effect` em 3.20.0. Atualizar apenas o lockfile respeitando esses pins conservaria as versões antigas.

Foram adicionados overrides limitados a esses pais e versões: `prisma@7.10.1 → mysql2@3.26.6` e `@prisma/config@7.10.1 → effect@3.22.6`. Ambos permanecem nas mesmas linhas principais dos pacotes anteriores. Ao atualizar o Prisma, revisar esses overrides e removê-los quando a distribuição oficial já incluir as correções.

`js-yaml`, `flatted`, `zod` e `typescript-eslint` foram atualizados dentro dos intervalos aceitos por seus consumidores, sem overrides globais. O novo `minimatch` vem da atualização do parser e não de uma substituição forçada em todos os consumidores.

## Evidências

- `npm run audit:dependencies -- --json`: zero vulnerabilidades reportadas em todas as dependências, inclusive desenvolvimento, na análise de 11/12/2026. A análise anterior do mesmo lockfile reportava 11 pacotes afetados: 4 altos e 7 moderados.
- `npx prisma validate`: schema válido.
- `npx prisma generate`: client 7.10.1 gerado com as dependências atualizadas.
- `npm test`: 29 testes aprovados.
- `npm run typecheck`: aprovado.
- `npm run build`: aprovado.

Não foram acessados banco de produção ou credenciais financeiras. Não houve migração ou transação financeira real.

## Scanner da Hostinger

A captura da Hostinger apresenta 17 registros de vulnerabilidade e um crítico, enquanto o `npm audit` consultado nessa data usa outra listagem de advisories. As contagens não são diretamente equivalentes: um pacote pode ter vários registros e os scanners podem atualizar suas bases em momentos diferentes.

As versões antigas dos pacotes visíveis na captura foram substituídas. Zero alertas no npm não comprova que a Hostinger já reanalisou a aplicação ou encerrou todos os registros mostrados na captura. Após publicar este commit, conferir a versão da implantação e solicitar/aguardar nova análise da Hostinger. Se persistir um alerta, conferir o pacote, a versão instalada e a versão corrigida indicada pelo próprio scanner.

## Publicação e prevenção

1. Incorporar a alteração revisada na `main` e aguardar a implantação da Hostinger.
2. A instalação deve usar o `package-lock.json` atualizado; a CI verifica isso com `npm ci`.
3. Não é necessário executar `prisma migrate deploy` por esta alteração; a geração do client continua no postinstall.
4. Reanalisar as dependências no painel da hospedagem.

A CI passa a executar `npm run audit:dependencies` como etapa bloqueante para alertas moderados, altos e críticos conhecidos pela base npm. Os problemas de lint de componentes documentados na revisão anterior são uma verificação separada e não foram ocultados por esta atualização.

Atualização de 17/12/2026: a auditoria da CI identificou o aviso GHSA-rfgr-cjwv-66j6 em versões transitivas de `semver`. O lockfile foi atualizado para `semver` 6.3.2 e 7.8.6, mantendo as respectivas versões principais e sem alterar dependências diretas. A auditoria completa deve continuar sendo executada em cada publicação.
