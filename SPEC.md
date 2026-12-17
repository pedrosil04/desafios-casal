# Spec do app de desafios do casal

Dec 17, 2026 · @Pedro Henrique Braga

## Decisões

PWA (React + Supabase) para dois usuários, com placar misto (meta do casal + duelo individual) e prova por foto. As regras do jogo são decididas pelos dois.

| Tema | Decisão | Impacto no app |
| --- | --- | --- |
| Plataforma | PWA instalável (celular + PC) | Um código só; o celular dela é Android, então push funciona sem restrição |
| Dinâmica | Mista | Meta conjunta (cooperação) + vencedor da semana (competição) |
| Prova | Foto tirada no app | Câmera própria, sem acesso à galeria |
| Regras | Decididas pelo casal | Metas e apostas editáveis nas configurações, nada fixo no código |
| Aposta | Em aberto | v1 guarda a aposta como texto livre; nenhum pagamento integrado |
| Banco em desenvolvimento | Só o projeto `desafios-casal` na nuvem, sem Docker | Migrations via `supabase link` + `supabase db push`; testes SQL em transação com `rollback` |
| Deploy | Vercel ligada ao repositório do GitHub | Cada push na `main` gera deploy automático; variáveis `VITE_*` ficam no painel da Vercel |

### Em aberto

- [ ] Aposta e recompensa: escolher o formato (lista de ideias na seção Regras do jogo)
- [ ] Celular do Pedro: se for iPhone, o push da v2 exige instalar o PWA na tela inicial (iOS 16.4+)
- [ ] Nome do app
- [ ] Estudo: foto obrigatória no fim da sessão ou só o timer (recomendado: obrigatória, por coerência com a academia)
- [ ] Metas iniciais de cada um (sessões de academia e minutos de estudo por semana)

## Regras do jogo

Cada pessoa é medida pelo percentual da própria meta, nunca por números absolutos. Assim quem treina 3x e quem treina 5x competem em pé de igualdade.

*Diagram: Toda atividade passa pelo parceiro antes de virar placar (ciclo semanal · 5 etapas)*

O único passo que depende do outro é a validação; os demais são automáticos ou individuais.

### Calendário

- Semana: segunda 00:00 a domingo 23:59, fuso America/Sao\_Paulo.
- Temporada: 4 semanas. As metas só mudam na virada da temporada, para ninguém baixar a meta no meio da semana para ganhar.
- Academia conta no máximo 1 check-in por dia. Estudo conta em minutos.

### Pontuação

O progresso em cada categoria é limitado a 120%, para que exagerar numa área não compense a outra. O placar semanal é a média das categorias com meta ativa:

```latex
\text{placar} = \frac{1}{n}\sum_{c=1}^{n} \min\left(\frac{\text{realizado}_c}{\text{meta}_c},\ 1{,}2\right)\times 100\%
```

Exemplo: meta de 4 treinos e 480 min de estudo; fez 3 treinos e 540 min. Academia 75%, estudo 112,5%, placar 93,75%.

### Fechamento de domingo

| Situação | Resultado |
| --- | --- |
| Os dois ≥ 100% e diferença ≥ 5 pontos | Recompensa conjunta; quem teve o maior placar ganha um bônus (escolhe o programa) |
| Os dois ≥ 100% e diferença < 5 pontos | Empate; só a recompensa conjunta |
| Só um ≥ 100% | Ele vence; o outro cumpre a aposta |
| Nenhum ≥ 100% | Os dois cumprem a penalidade do casal |

A regra “o vencedor precisa ter batido a meta” impede vitórias vazias, como ganhar com 40% contra 30%. A sequência de semanas em que os dois bateram a meta aparece na tela inicial como placar do casal.

O resultado fica definitivo na segunda às 23:59, quando fecha a janela de 24 h para contestar as atividades de domingo.

### Coringa

Cada pessoa tem 1 coringa por temporada. Ele abate 1 treino ou 120 min de estudo da meta de uma semana (doença, viagem, prova) e pode ser usado até domingo 23:59. O parceiro vê quando foi usado.

### Ideias de aposta para decidirem juntos

- Quem perde lava a louça na semana seguinte.
- Quem perde paga o açaí ou o lanche do fim de semana.
- Quem ganha escolhe o filme, o restaurante ou o programa.
- Penalidade do casal: sem delivery na semana seguinte.
- Recompensa conjunta: um date planejado ao fim de cada temporada com 3 ou mais semanas do casal.

## Prova e validação

Toda atividade nasce pendente e vira aprovada sozinha após 24 h se o parceiro não contestar. Assim ninguém fica travado esperando aprovação.

| Categoria | Prova exigida | Regras |
| --- | --- | --- |
| Academia | 1 foto tirada pela câmera do app | Sem galeria; horário gravado pelo servidor, não pelo celular; até 1 por dia |
| Estudo | Timer concluído + 1 foto do material no fim | Sessão mínima de 25 min; timer continua com a tela apagada; pausar não zera |

### Ciclo de vida de uma atividade

1. Criada como pendente no momento do check-in. Não existe registro retroativo de dias anteriores.
2. O parceiro recebe no feed e pode aprovar, reagir ou contestar.
3. Sem ação em 24 h, conta como aprovada (calculado na consulta, sem rotina agendada).
4. Contestada não conta no placar. O dono pode responder com uma nota; a decisão final é conversada fora do app.

### Detalhes técnicos da foto

- Câmera via `getUserMedia` dentro do app, em vez de `<input type="file">`, que deixaria escolher foto da galeria.
- Compressão no celular antes do envio: WebP, lado maior com 1280 px, cerca de 150 a 250 KB por foto.
- Armazenada em bucket privado; só o casal acessa, por link assinado que expira.

## Telas da v1

Sete telas, com navegação por barra inferior no celular e lateral no PC. A tela Hoje resolve 90% do uso: check-in em no máximo dois toques.

| Tela | Conteúdo | Ações principais |
| --- | --- | --- |
| Entrar | Login por link no e-mail; primeiro acesso cria o casal ou entra com código de convite de 6 caracteres | Entrar, convidar parceiro(a) |
| Hoje | Dois anéis de progresso da semana (você e o parceiro), placar do casal, sequência de semanas, aviso “fulano já treinou hoje” | Check-in academia, Iniciar estudo |
| Check-in academia | Câmera em tela cheia, campo opcional de observação | Tirar foto, Enviar |
| Timer de estudo | Contagem regressiva tipo Pomodoro (25 min padrão), matéria opcional; foto do material ao concluir | Iniciar, Pausar, Concluir |
| Feed | Atividades dos dois, mais recentes primeiro, com foto, duração e status | Aprovar, Reagir, Contestar |
| Semana | Placar parcial ou final, regra aplicada, aposta e recompensa da semana, histórico da temporada | Usar coringa, Editar aposta |
| Ajustes | Metas por categoria (editáveis na virada da temporada), nome, sair | Salvar metas |

Requisitos de interface: tema claro e escuro, alvos de toque com pelo menos 44 px, funciona offline para abrir (o envio da foto fica em fila até ter rede).

## Arquitetura

PWA em React + Vite + TypeScript, servido pela Vercel, falando direto com o Supabase. Não há servidor próprio na v1: as regras de segurança ficam no banco (RLS), não no front.

*Diagram: O app fala direto com o Supabase; a Vercel só entrega os arquivos (arquitetura · v1 e push da v2)*

O tracejado é v2. Bibliotecas: `@supabase/supabase-js`, `vite-plugin-pwa` (manifest e service worker), Tailwind, `browser-image-compression` (WebP) e Vitest para testes.

### Onde ficam os dados

Dados e fotos ficam no Supabase, região São Paulo (sa-east-1); o app fica na Vercel e o código no GitHub, todos em contas do casal. Nada roda dentro do Claude: depois de publicado, o app funciona sem ele. O plano gratuito pausa o projeto após cerca de 7 dias sem uso; reativar no painel não apaga dados.

## Banco de dados

Sete tabelas no Supabase (Postgres), com Row Level Security: cada pessoa só lê dados do próprio casal e só altera o status de atividades do parceiro, via função. O placar sai de uma view, sem rotina agendada na v1.

### Tabelas

```sql
create type category as enum ('gym', 'study');
create type activity_status as enum ('pending', 'approved', 'contested');

create table couples (
  id uuid primary key default gen_random_uuid(),
  invite_code text unique not null default upper(substr(md5(random()::text), 1, 6)),
  created_at timestamptz not null default now()
);

create table profiles (
  id uuid primary key references auth.users on delete cascade,
  display_name text not null,
  couple_id uuid references couples on delete set null,
  created_at timestamptz not null default now()
);

-- Meta por temporada. gym = sessões/semana; study = minutos/semana
create table goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles on delete cascade,
  category category not null,
  weekly_target numeric not null check (weekly_target > 0),
  season_start date not null, -- sempre uma segunda-feira
  unique (user_id, category, season_start)
);

create table activities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles on delete cascade,
  couple_id uuid not null references couples on delete cascade,
  category category not null,
  created_at timestamptz not null default now(), -- horário do servidor
  duration_min int check (duration_min >= 0),
  proof_path text not null,
  note text,
  status activity_status not null default 'pending',
  reviewed_at timestamptz
);

-- No máximo 1 academia por dia (dia no fuso de Brasília)
create unique index one_gym_per_day on activities
  (user_id, ((created_at at time zone 'America/Sao_Paulo')::date))
  where category = 'gym';

create table weeks (
  couple_id uuid references couples on delete cascade,
  week_start date not null,
  stake_text text,  -- aposta de quem perde
  reward_text text, -- recompensa conjunta
  primary key (couple_id, week_start)
);

create table joker_uses (
  user_id uuid references profiles on delete cascade,
  week_start date not null,
  category category not null,
  primary key (user_id, week_start)
);

create table reactions (
  activity_id uuid references activities on delete cascade,
  user_id uuid references profiles on delete cascade,
  emoji text not null,
  primary key (activity_id, user_id)
);
```

### Segurança (RLS e funções)

```sql
create function my_couple_id() returns uuid
language sql stable security definer set search_path = public as $$
  select couple_id from profiles where id = auth.uid()
$$;

alter table activities enable row level security;

create policy "casal lê" on activities for select
  using (couple_id = my_couple_id());

create policy "dono cria" on activities for insert
  with check (user_id = auth.uid() and couple_id = my_couple_id());
-- Sem policy de update: status muda só pela função abaixo

create function review_activity(p_id uuid, p_status activity_status) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_status = 'pending' then raise exception 'status inválido'; end if;
  update activities
     set status = p_status, reviewed_at = now()
   where id = p_id
     and couple_id = my_couple_id()
     and user_id <> auth.uid()                        -- só o parceiro
     and created_at > now() - interval '24 hours';    -- janela de contestação
  if not found then raise exception 'sem permissão ou fora do prazo'; end if;
end $$;
```

As demais tabelas seguem o mesmo padrão: leitura quando `couple_id = my_couple_id()` (ou o `user_id` pertence ao casal) e escrita só nas próprias linhas. Criar casal e entrar por código são funções `security definer` (`create_couple()`, `join_couple(code)`), que também recusam um terceiro membro.

Fotos: bucket privado `proofs`, caminho `{couple_id}/{user_id}/{activity_id}.webp`. Policy de leitura quando a primeira pasta é `my_couple_id()`; de escrita quando a segunda pasta é `auth.uid()`.

### Placar semanal

```sql
create view weekly_scores with (security_invoker = true) as
with targets as (
  select g.user_id, g.category, w::date as week_start,
         g.weekly_target - case
           when j.user_id is null then 0
           when g.category = 'gym' then 1 else 120 end as target
  from goals g
  cross join generate_series(g.season_start, g.season_start + 21, interval '7 days') w
  left join joker_uses j
    on j.user_id = g.user_id and j.week_start = w::date and j.category = g.category
),
done as (
  select user_id, category,
         date_trunc('week', created_at at time zone 'America/Sao_Paulo')::date as week_start,
         sum(case when category = 'gym' then 1 else duration_min end) as realized
  from activities
  where status <> 'contested'
  group by 1, 2, 3
),
per_cat as (
  select t.user_id, t.week_start, t.category,
         least(coalesce(d.realized, 0) / nullif(t.target, 0), 1.2) as pct
  from targets t
  left join done d using (user_id, category, week_start)
)
select user_id, week_start, round(avg(pct) * 100, 1) as score
from per_cat
group by 1, 2;
```

O resultado do casal (vencedor, empate, penalidade) é uma função TypeScript pura no front, alimentada por essa view, com testes unitários cobrindo as 4 linhas da tabela de fechamento. Na virada da temporada o app copia as metas para o novo `season_start`, se ninguém as alterar. Os detalhes do SQL (fuso, `generate_series` com datas) devem ser validados pelo Claude Code antes de subir. Como não há banco local (sem Docker), a validação roda no projeto da nuvem dentro de transações com `rollback`.

## Antes de começar

Cerca de 30 minutos de preparo, uma vez só. As decisões ainda em aberto não travam o início: aposta e metas são editáveis no app, o nome só entra na etapa 8 e a foto no estudo precisa estar decidida até a etapa 6.

- [x] Contas no Supabase e na Vercel (usuário `pedrosil04`, plano Hobby)
- [x] Repositório privado no GitHub: https://github.com/pedrosil04/desafios-casal (branch `main`)
- [x] Projeto `desafios-casal` na Vercel ligado a esse repositório (`vercel git connect`), com as variáveis `VITE_*` cadastradas; push na `main` gera deploy automático
- [x] Projeto no Supabase `desafios-casal` criado: ref `queodpuwcqgvwcwwdfxd`, região sa-east-1 (São Paulo)
- [ ] Senha do banco: não é necessária por enquanto (migrations aplicadas pelo conector do Supabase). Só redefinir no painel se algum dia for usar `supabase link`
- [x] No PC: Node.js LTS, Git e Claude Code instalados
- [x] ~~Docker Desktop para o Supabase local~~: decidido não instalar. Sem Supabase local; o desenvolvimento usa direto o projeto `desafios-casal` na nuvem
- [x] Este doc exportado em Markdown como `SPEC.md` numa pasta nova, mais o `CLAUDE.md`

Segurança: só a chave pública (publishable/anon) do Supabase vai para o front. A chave `service_role` e a senha do banco nunca entram no código nem no GitHub; ficam em `.env.local`, que vai no `.gitignore`.

## Plano de implementação para o Claude Code

Oito etapas, uma por sessão do Claude Code, cada uma só termina quando o critério de pronto passa. Estimativa: 2 fins de semana para a v1 (confiança média).

Como usar: exporte este doc em Markdown, salve como `SPEC.md` na raiz do repositório e crie um `CLAUDE.md` com a linha “Leia SPEC.md. Implemente só a etapa pedida e pare no critério de pronto.” Peça uma etapa por vez: “Implemente a etapa 3 do SPEC.md”.

1. ✅ **Concluída (17/12/2026).** Base do projeto: Vite + React + TypeScript + Tailwind, Supabase CLI (sem banco local), repositório no GitHub ligado à Vercel.
   - Pronto quando: a página vazia roda local e abre num link de preview da Vercel.
2. ✅ **Concluída (17/12/2026).** Banco: migration `supabase/migrations/20261217171208_core_schema.sql` aplicada no projeto `desafios-casal` pelo conector do Supabase (registrada no histórico de migrations do projeto, então `supabase db push` não a reaplica). Sem seed persistente: o banco real fica vazio até vocês se cadastrarem.
   - Pronto quando: testes SQL provam que um usuário não lê outro casal, não aprova a própria atividade e não contesta depois de 24 h.
   - Resultado: 29 testes em `supabase/tests/etapa2_rls_tests.sql`, todos passando, rodados como um script só que termina com erro proposital (`TODOS_OS_TESTES_PASSARAM`) para desfazer tudo. Rodar de quarta a domingo: o script cria uma academia “hoje” e mais academias na segunda e na terça da semana atual, usadas como dias já passados. Rodando numa segunda, a terça ainda seria futuro; rodando numa terça, a academia de “hoje” bate com a da terça e esbarra no índice de 1 academia por dia. Nos dois casos falta um treino e o teste 10 (placar 93,75%) falha.
   - Além do SQL desta spec, o banco também: cria o perfil automaticamente no cadastro; força dono, casal, horário e status `pending` em toda atividade criada pelo app (não dá para forjar data); exige estudo de no mínimo 25 min; bloqueia meta nova no meio da temporada; tem as funções `create_couple()`, `join_couple(code)`, `review_activity(id, status)` e `use_joker(category)`; o bucket `proofs` aceita só WebP ou JPEG de até 1 MB.
   - Avisos do Supabase: 6 alertas "função SECURITY DEFINER executável por usuário logado". São intencionais: são as funções que o app chama e cada uma valida as regras por dentro.
3. ✅ **Concluída (17/12/2026).** Login e casal: link por e-mail, criar casal, entrar por código.
   - Pronto quando: dois e-mails formam um casal e um terceiro é recusado.
   - Resultado: testado de ponta a ponta no Chrome contra o projeto da nuvem. `pedrohvt6@gmail.com` criou o casal `662C34`, `pedrohvt6+teste@gmail.com` entrou com o código digitado em minúsculas e a tela Hoje mostrou os dois nomes; `pedrohvt6+teste2@gmail.com` foi recusado com “Esse casal já tem duas pessoas.” (HTTP 400 em `join_couple`).
   - Fluxo de auth: `flowType: 'implicit'`, porque o link aberto no navegador interno do Gmail não tem o verificador do PKCE. Site URL e os três Redirect URLs foram configurados no painel do Supabase; o `supabase/config.jsonc` guarda os mesmos valores, mas o `config push` não rodou (o CLI exige `supabase login` num terminal com TTY).
   - O SMTP gratuito do Supabase limita os e-mails de login a poucos por hora e devolve HTTP 429; a tela traduz isso em “Muitos e-mails em pouco tempo”.
   - Sobrou no banco o usuário de teste `pedrohvt6+teste2@gmail.com`, sem casal. Apagar no painel de Authentication quando quiser.
4. ✅ **Concluída (17/12/2026).** Metas: tela Ajustes, gravando por temporada.
   - Pronto quando: metas salvas aparecem na view com placar 0%.
   - Resultado: na tela Ajustes, com as metas do exemplo do SPEC (4 treinos e 480 min), a temporada de 14/12/2026 foi gravada e a `weekly_scores` passou a devolver as 4 semanas (14/12, 21/12, 28/12 e 04/01) com placar 0,00%. A tela mostra “Placar desta semana: 0%”.
   - A segunda-feira da semana vem da função `current_week_start()` do banco, não do relógio do celular, para o fuso ser sempre o de Brasília. O resto da aritmética de datas roda em UTC, onde nenhum dia tem 23 ou 25 horas.
   - Com uma temporada em curso, a tela passa a editar a próxima (11/01/2027) e mostra as metas em vigor só para leitura; os campos já vêm preenchidos com elas, que é a cópia das metas na virada da temporada. Quem decide o que pode ser editado é o banco: a policy de update exige `season_start > current_week_start()` e o trigger `goals_check_season` recusa meta nova a menos de 28 dias de outra.
   - A tela Ajustes também grava o nome (única coluna de `profiles` com grant de update) e tem o Sair. Enquanto não existe a barra de navegação da etapa 8, a tela Hoje tem um botão Ajustes.
5. ⏳ **Em verificação (17/12/2026).** Check-in de academia: câmera com `getUserMedia`, compressão WebP, upload, registro.
   - Pronto quando: no Chrome do Android o check-in leva menos de 10 s e o segundo do dia é recusado.
   - Feito e testado no PC com uma câmera falsa: câmera em tela cheia, foto, observação opcional, envio. O registro entrou como `pending`, com a foto em `{couple_id}/{user_id}/{activity_id}.webp` no bucket `proofs` como `image/webp`, e a tela de sucesso mostrou o tempo do envio. Falta a medida real no Chrome do Android.
   - O id da linha nasce no cliente (`crypto.randomUUID()`), porque o nome da foto precisa dele antes do insert: `activities` não tem grant de update, então `proof_path` não dá para preencher depois. A foto sobe antes do insert: linha sem prova contaria no placar sem nada para mostrar, enquanto foto sem linha só gasta bytes.
   - O segundo check-in do dia é barrado em três camadas: o botão da tela Hoje vira “Você já treinou hoje” e fica desabilitado (verificado); uma checagem antes do upload evita foto órfã na corrida entre dois aparelhos; e o índice `one_gym_per_day` é a palavra final (provado no teste 8 da etapa 2). As duas mensagens de erro caem no mesmo texto: “Você já fez o check-in da academia hoje.”
   - Compressão feita por canvas (`toBlob('image/webp')`, maior lado 1280 px, qualidade caindo de 0,82 até caber em 250 KB), não pela `browser-image-compression` que o SPEC listava: a biblioteca serve para encolher um arquivo escolhido pela pessoa, e aqui os pixels já estão na memória como quadro de vídeo. Uma dependência a menos e nenhum arquivo intermediário em tamanho cheio. O peso real de 150 a 250 KB só dá para confirmar com foto de verdade.
6. Timer de estudo: guarda o horário de início e calcula o tempo pela diferença de relógio, porque o navegador congela timers com a tela apagada; foto ao concluir.
   - Pronto quando: 25 min com a tela apagada contam 25 min.
7. Feed e validação: Supabase Realtime, aprovar, contestar, reagir.
   - Pronto quando: a atividade aparece no outro celular em menos de 3 s.
8. Placar, semana e instalação: tela Semana, função de fechamento com testes, manifest e service worker, deploy de produção.
   - Pronto quando: os 4 cenários da tabela de fechamento passam nos testes, o exemplo da seção Pontuação dá 93,75% e o app instala na tela inicial dos dois celulares.

Custo mensal esperado: R$ 0 nos planos gratuitos do Supabase e da Vercel para dois usuários. Fotos de \~200 KB, 2 por dia por pessoa, somam cerca de 24 MB por mês, bem abaixo de 1 GB de armazenamento gratuito do Supabase (confiança média nos limites atuais do plano).

## Backlog v2 e v3

A v2 só começa depois de 2 semanas de uso real da v1. O uso mostra o que falta melhor que o planejamento.

| Versão | Recurso | Por quê | Esforço |
| --- | --- | --- | --- |
| v2 | Notificações push (lembrete no horário escolhido + “parceiro completou”) | A pressão social é o gatilho mais forte | Médio: Web Push com VAPID, pg\_cron + Edge Function |
| v2 | Estudar juntos ao vivo | Cada um vê o timer do outro rodando | Baixo: Supabase Realtime presence |
| v2 | Duelos do dia (“quem estuda mais hoje”, “treino antes das 7h”) | Renova o interesse no meio da semana | Médio |
| v2 | Gráficos de histórico por temporada | Mostra a evolução | Baixo |
| v3 | Check-in automático por localização da academia | Menos fricção | Médio; geolocalização no PWA só funciona com o app aberto |
| v3 | Integração com Health Connect (Android) | Treino registrado sem foto | Alto: exige app nativo |
| v3 | Desafios surpresa gerados por IA | Variedade após meses de uso | Médio |
