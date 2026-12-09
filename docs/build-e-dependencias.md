# Build e dependências

- Node 22.23.4 e PNPM 12.16.1, conforme o ambiente Pages. Instale com `pnpm install --frozen-lockfile`.
- Desenvolvimento: `pnpm dev`. O backend é um projeto separado (backend-share); configure VITE_API_PROXY_TARGET para o Worker local quando necessário. Não existe dev-server/server.ts neste repositório.
- Validação: `pnpm type-check`, `pnpm lint`, `pnpm test`, `pnpm build`, `pnpm exec playwright install chromium` e `pnpm test:browser`.
- O type-check principal abrange src, shared, components e lib. Os projetos de demonstração animated-* têm configuração própria e não são raízes do type-check da aplicação; imports usados pela aplicação continuam verificados. O Kanban mantém seu type-check separado com aliases próprios. Vite e Playwright usam tsconfig.node.json.
- O pipeline principal usa SWC, Tailwind 3 e PostCSS. O plugin React Babel e a integração Tailwind 4 são utilizados nos projetos de demonstração e no Kanban; por isso permanecem como devDependencies. Não misturar diretivas Tailwind 4 no CSS principal.
- Motion e Framer Motion possuem consumidores existentes; preferir motion/react em código novo. Migrar os imports existentes em PR específico com testes de dock, animações e Kanban antes de remover uma dependência.
- Preservar as bibliotecas PDF, mapas e captura de HTML até auditar os consumidores e testar equivalência funcional.
- Não autorizar todos os scripts de instalação. SWC e esbuild necessitam dos scripts de build; o script de core-js é recusado. Skills de dotenv não são necessárias.
- O lockfile mantém as versões resolvidas; não atualize dependências em PRs de configuração sem necessidade.
