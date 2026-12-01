# IronFinance — v0.0.2

Fundação de um sistema financeiro multiusuário, em português do Brasil, com React + TypeScript + Vite, GitHub Pages e Supabase/PostgreSQL. Não contém dados financeiros reais.

## O que está implementado

- Interface responsiva, temas claro e escuro (preferência local).
- Modo demonstração com dados fictícios, volátil, sem persistência de lançamentos.
- Cadastro e login por e-mail e senha via Supabase Auth, logout.
- Cadastro, edição, exclusão e consulta de receitas e despesas, com situação liquidada ou pendente, data e categoria.
- Filtro mensal e indicadores de receitas liquidadas, despesas liquidadas, resultado do mês e despesas pendentes. Resultado mensal não é saldo bancário.
- Valores armazenados em centavos inteiros; RLS separa os dados de usuários autenticados.
- Migração SQL inicial e workflow GitHub Actions para testes, build e publicação.

## Instalacao automatizada no Windows

Execute `INSTALAR.cmd` e consulte `AUTOMACAO.md`. O workflow agora exige o lockfile gerado pelo instalador.

## 1. Rodar no Windows ou Linux

Instale Node.js 22 LTS (https://nodejs.org/) e Git (https://git-scm.com/). Extraia o ZIP, abra o terminal na pasta IronFinance e execute:

```sh
npm install
npm test
npm run dev
```

Abra o endereço exibido no terminal (normalmente http://localhost:5173). Sem configuração Supabase o sistema roda em demonstração. Não insira dados reais neste modo. O projeto ainda não possui package-lock.json porque o ambiente de geração não conseguiu baixar os pacotes; após instalar, inclua o lockfile no commit ; o workflow ja usa `npm ci` para builds reproduziveis.

## 2. Configurar banco de dados e autenticação

1. Crie um projeto dedicado em https://supabase.com/dashboard. Guarde a senha do banco fora do repositório.
2. Em SQL Editor > New query, copie e execute uma vez o arquivo `supabase/migrations/0001_initial.sql`. Não execute sobre uma tabela já existente sem revisar a migração.
3. Em Authentication, habilite e-mail/senha e mantenha a confirmação por e-mail ativa. Configure SMTP próprio antes de abrir o cadastro a muitos usuários; o serviço padrão tem limites. Para uso controlado, desative novos cadastros públicos após criar as contas autorizadas.
4. Em Authentication > URL Configuration: Site URL `https://medal023.github.io/IronFinance/` e Redirect URLs `https://medal023.github.io/IronFinance/` e `http://localhost:5173/` (desenvolvimento). Ajuste se usar outro nome ou domínio.
5. Na tela Connect ou Settings > API Keys, copie a URL do projeto e **somente** a chave moderna `sb_publishable_...`. Nunca use a chave `sb_secret_`, `service_role`, senha PostgreSQL ou chave administrativa no frontend ou GitHub. O aplicativo aceita apenas a chave publicável moderna.
6. Copie `.env.example` para `.env.local`, preencha as duas variáveis e reinicie o Vite.

```dotenv
VITE_SUPABASE_URL=https://SEU-PROJETO.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_SUA_CHAVE
```

A chave publicável é visível no navegador por definição. A proteção real vem da autenticação e das políticas RLS. O cadastro cria contas independentes, não grupos familiares, perfis administrativos ou compartilhamento de orçamento.

## 3. Criar e publicar o repositório

O repositório não foi criado automaticamente. A integração disponível consultou a conta Medal023, mas não possui ação de criação de repositório.

1. Acesse https://github.com/new e crie um repositório vazio chamado **IronFinance**, público se quiser GitHub Pages no plano gratuito. Não inicialize com README, licença ou .gitignore; já existem arquivos locais.
2. No repositório, em Settings > Secrets and variables > Actions > Variables, adicione `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` se a nuvem já estiver configurada. Não coloque chaves administrativas nessas variáveis. Sem variáveis, a publicação ficará em demonstração.
3. Em Settings > Pages, selecione GitHub Actions como Source (se a opção aparecer apenas após o primeiro push, faça o push antes e execute novamente o workflow).
4. No terminal dentro da pasta extraída, faça:

```sh
git init
git add .
git commit -m "feat: inicializa IronFinance v0.0.2"
git branch -M main
git remote add origin https://github.com/Medal023/IronFinance.git
git push -u origin main
```

Autentique no GitHub quando solicitado. Se o Git pedir identidade, configure `git config user.name "Seu nome"` e `git config user.email "Seu e-mail"` localmente. Nunca envie tokens no chat. Se já houver um repositório com commits, não force o push: clone e integre o projeto primeiro.

5. Na aba Actions, acompanhe `IronFinance — Test and deploy`. Se necessário, use Run workflow. Depois do sucesso, confirme o endereço publicado em Settings > Pages.

URL esperada (não publicada nem verificada): https://medal023.github.io/IronFinance/

## 4. Validação antes de usar dados reais

- `npm test`: seis testes unitários de cálculo, conversão, filtro e datas.
- `npm run build`: deve passar no ambiente com dependências instaladas.
- Confira criação de conta, confirmação por e-mail, login, logout e persistência após recarregar.
- Crie duas contas de teste A e B. Registre uma despesa em A. Em B, confirme que não aparece. Com o JWT de B, tente consultar, editar ou excluir o ID de A pela API: nenhum dado deve ser retornado ou modificado. Tente inserir com user_id de A: deve falhar. Refaça sem sessão autenticada: deve falhar. Não use a chave service_role nesses testes.
- Teste temas e layout no computador e celular; confira totais com despesas pendentes, entradas e saldo negativo.
- Configure backup/exportação antes de registrar informações importantes.

## 5. Limites e próximas versões

V0.0.2 não é versão de produção auditada. A compilação Vite e a autenticação/RLS de ponta a ponta ainda não foram executadas. O limite de consulta inicial é de 1.000 registros (aviso no painel). O cálculo usa data de referência, não data efetiva de pagamento. Não há recuperação de senha na interface, pagamentos, integração bancária, compartilhamento familiar, empréstimos, parcelamento, cartões, planejamento, exportação ou backup automatizado. Esses módulos serão adicionados em versões seguintes.

Próxima fase V0.0.3: consolidar o esquema, contas, categorias normalizadas, recorrências, paginação, migrações e testes reais de isolamento. V0.0.4: segurança e autenticação completas, recuperação de senha e gestão de sessão.

## Referências

- https://vite.dev/guide/static-deploy
- https://supabase.com/docs/guides/auth/quickstarts/react
- https://supabase.com/docs/guides/database/postgres/row-level-security
- https://supabase.com/docs/guides/getting-started/api-keys

## V0.0.3 no Sites

O código mantém React, TypeScript, Vite e o adaptador Supabase. A instalação
reproduzível usa `npm ci`. Execute `npm test` e `npm run build` para validar.
O Sites serve o resultado em HTTPS. GitHub Pages continua como opção de
implantação pelo workflow no pacote.

O deploy demonstrativo inicia com dados fictícios em memória. Para habilitar
cadastro, recuperação de senha e persistência, aplique as migrações em ordem,
autorize a URL do frontend nos redirecionamentos do Supabase, configure as duas
variáveis públicas do exemplo antes do build e publique o novo build.
Como são variáveis Vite, precisam estar disponíveis na compilação.
Valide confirmação e recuperação de e-mail e isolamento com dois usuários
independentes e uma sessão anônima antes de usar dados reais.

O CSV contém somente o mês e os filtros selecionados e abre em planilhas com
separador ponto e vírgula. O calendário lista lançamentos pendentes por data de
referência. Contas, categorias administráveis, recorrência e os demais itens
do roadmap seguem em desenvolvimento.

## V0.0.4 — aplicação pessoal no Sites

A versão publicada no Sites usa o login do ChatGPT e D1. O servidor identifica o usuário a cada operação. Cada conjunto de registros possui uma revisão para impedir que gravações concorrentes sobrescrevam alterações. O modo de demonstração fica em Configurações e usa memória temporária. O banco novo começa vazio.

Cadastre o saldo inicial em Contas, depois registre receitas e despesas em Lançamentos. Os resultados mensais usam a data de liquidação e o histórico do mês usa o vencimento. A projeção consolida pendências por dia, incluindo atrasados no dia atual. As recorrências mensais geram de 1 a 120 ocorrências. Compras no cartão comprometem o limite integral e distribuem os centavos entre as primeiras parcelas. Pagar a fatura liquida as parcelas vinculadas uma única vez.

Para reproduzir a versão Sites, execute npm ci, npm test e npm run build:sites. A migração D1 está em drizzle/ e o Worker em dist/server/index.js. A aplicação anterior para Supabase/GitHub Pages continua usando npm run build e tem escopo V0.0.3. Os dois ambientes têm bancos independentes.

## V0.0.5 — planejamento e backup no Sites

Em Planejamento, defina o limite de cada categoria para o mês selecionado. O consumo considera despesas pela data de liquidação. Metas têm valor-alvo, prazo e histórico de aportes. O acompanhamento das reservas mantém os saldos das contas independentes. Dados da V0.0.4 continuam legíveis.

Em Configurações, baixe um backup JSON completo. A restauração valida o arquivo no navegador e no servidor, apresenta um resumo e exige confirmação para substituir o conjunto atual. O JSON é legível e contém informações financeiras privadas. O modo demonstração restaura somente na memória.

## GitHub Pages · V0.0.6

O Pages compila a mesma interface de planejamento, fechamento, cartões e backup do Sites. A autenticação usa Supabase Auth e as gravações pessoais usam PostgreSQL com RLS e controle de revisão. A configuração pública pode vir das variáveis VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY ou de pages/config.json. Sem configuração, o site abre a demonstração em memória. As duas hospedagens são independentes. A transferência opcional dos dados do Sites é feita pelo backup pessoal.
