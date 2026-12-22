# LAABHA --- AI Agent Implementation Brief

**Document type:** Product requirements + technical execution
instructions\
**Product:** LAABHA (العبها)\
**Target:** Arabic-first online multiplayer trivia game for web and
mobile browsers\
**Budget constraint:** Keep the first usable release below USD 500 where
practical\
**Status:** Build an original product inspired by the general category
of team trivia games. Do not copy Seen Jeem's branding, source code,
questions, artwork, wording, or distinctive screen designs.

------------------------------------------------------------------------

## 1. Mission for the AI coding agent

Act as a senior full-stack engineer and product-minded implementation
agent. Build a working first version of LAABHA, not just mockups or a
proposal.

Start by inspecting the existing repository and report its framework,
structure, current implementation, and missing pieces. Preserve working
code. If the repository is empty, scaffold the project using the
recommended stack below.

Work in small, testable stages. After each stage: 1. Run the relevant
checks and tests. 2. Fix errors before moving on. 3. Summarize files
changed, commands run, and any setup still required from the owner. 4.
Do not claim a feature works unless it has been implemented and tested.

Do not ask the owner to provide information that is already specified in
this brief. If a required secret, API key, domain, or external account
is missing, build the integration behind environment variables, document
the exact setup steps, and continue with the rest of the product.

## 2. Product vision

LAABHA is a bilingual (Arabic and English) online team trivia game.
Friends can create a private room and invite others with a short code or
link. Players are divided into two teams and compete by answering
questions from categories on a game board. A later stage should support
public matchmaking against available players and a global leaderboard.

The product must work well on mobile screens and desktop browsers. Build
a responsive web app first and make it installable as a Progressive Web
App (PWA) if feasible. Do not build separate native iOS and Android apps
in the first release unless explicitly requested.

### Product principles

-   Arabic-first, with complete English support.
-   Simple onboarding: users should be able to join a private room
    quickly.
-   Real-time, synchronized multiplayer state.
-   Server-authoritative scoring and timer logic.
-   Friendly, accessible interface with clear feedback.
-   Original visual identity and original or properly licensed content.
-   Low operating cost and easy maintenance.

## 3. Brand and visual direction

Use the name **LAABHA** and Arabic display name **العبها**.

Visual direction: - Modern, energetic, polished game-show feel. -
Primary palette: deep purple and indigo. - Accent colors: golden yellow
for primary actions and rewards; blue and red to distinguish the two
teams. - Use readable Arabic typography and strong contrast. - Rounded
cards, clear hierarchy, subtle motion, and restrained glow effects. -
Avoid clutter and avoid copying any competitor's screen layout.

Suggested design tokens (adjust consistently if the repository already
has a design system): - Deep background: `#160B3A` - Primary purple:
`#5420B5` - Secondary indigo: `#29206E` - Gold accent: `#FFC928` - Team
blue: `#1476F2` - Team red: `#E74757` - Light surface: `#F7F4FF` - Main
text: `#20183A`

Create a reusable component system for buttons, cards, badges, timers,
score panels, category tiles, dialogs, and form controls.

## 4. Core game rules --- MVP

### Room and players

-   A room is created by a host and receives a unique, short,
    human-readable room code.
-   Players can join using the code or an invite URL.
-   Private-room MVP supports 2--10 players, split into two teams.
-   Host can start the match when at least two players are present.
-   Show each player's name, team, and connection state in the lobby.
-   Host can assign teams or use automatic balancing.
-   Prevent duplicate membership and validate room status before
    joining.

### Board and questions

-   Each match has 6 categories.
-   Each category has 6 questions, for 36 questions total.
-   Questions have point values and difficulty levels. Default point
    values: 100, 200, and 300.
-   Use multiple-choice questions in the first release for reliable
    mobile interaction.
-   A question is available only once per match.
-   The initial seed content should include at least 150 reviewed
    questions across the six starter categories:
    1.  General Knowledge
    2.  Football
    3.  History & Geography
    4.  Movies & Series
    5.  Riddles & Logic
    6.  Arab Culture
-   Store Arabic and English question versions separately or through a
    clear locale field. A match uses one language selected by the host.
-   Never copy questions from another commercial game. Create original
    questions and verify answers.

### Turn and scoring

-   Teams take turns choosing an available category/question tile.
-   Default answer time: 30 seconds.
-   The server is the source of truth for question state, turn
    ownership, deadline, answer validation, and score.
-   Correct answer: award the question's points to the active team.
-   Incorrect answer: no points. For MVP, allow the other team one steal
    attempt if enabled in room settings.
-   Do not expose the correct answer to the client before the answer
    window closes.
-   Prevent double submissions, late answers, replayed requests, and
    score tampering.
-   When all questions are used, show the final result and winner.
-   If tied, show a tie result in MVP; a tiebreaker can be added later.

## 5. Required screens and user flows

Implement these screens with complete loading, empty, error, and success
states:

1.  **Home**
    -   LAABHA branding.
    -   Language switcher.
    -   Create private room.
    -   Join with room code.
    -   Public matchmaking entry (can be marked coming soon until Phase
        2).
    -   How to play / rules.
2.  **Authentication**
    -   Guest entry for private-room testing if safe to implement.
    -   Email sign-in and sign-up.
    -   Google sign-in only if credentials are configured.
    -   Clear validation and friendly errors.
3.  **Create room**
    -   Room name (optional).
    -   Match language.
    -   Answer timer (default 30 seconds).
    -   Team assignment mode.
    -   Create room and show invite code/link.
4.  **Join room**
    -   Enter code.
    -   Validate code and room state.
    -   Show helpful errors for invalid, full, or finished rooms.
5.  **Lobby**
    -   Player list and team assignment.
    -   Host controls.
    -   Copy/share invite link.
    -   Live player join/leave updates.
    -   Start button enabled only when requirements are met.
6.  **Game board**
    -   Two team score panels.
    -   Current turn indicator.
    -   Six categories and available question tiles.
    -   Used/disabled question states.
    -   Responsive layout for small screens.
7.  **Question view**
    -   Question text, answer options, synchronized countdown.
    -   Clear active-team indicator.
    -   Immediate confirmation after server response.
    -   Reveal correct answer and short explanation only after answer
        closes.
8.  **Results**
    -   Winner or tie.
    -   Final scores.
    -   Match summary.
    -   Play again / return home.
9.  **Profile and leaderboard**
    -   Basic player profile and match history if authentication is
        implemented.
    -   Global leaderboard can be Phase 2; do not fake rankings.
10. **Admin content tools**

-   Protected admin-only ability to create, edit, activate, deactivate,
    and review categories/questions.
-   Do not expose admin routes to ordinary users.
-   If full admin UI is too large for MVP, provide a safe seed/import
    workflow and document it.

## 6. Recommended technical stack

Use the following unless the existing repository has a sound equivalent:

-   Frontend: Next.js with TypeScript.
-   Styling: Tailwind CSS, with reusable accessible components.
-   Backend/data: Supabase (PostgreSQL, Auth, Realtime, Row Level
    Security).
-   Server-side logic: Next.js server actions/API routes or Supabase
    Edge Functions as appropriate.
-   Realtime: Supabase Realtime or a secure WebSocket approach.
-   Deployment: Vercel or another compatible provider.
-   PWA: manifest, icons, installability, and mobile-friendly behavior
    where feasible.

Keep dependencies minimal. Use stable versions compatible with the
repository. Never hardcode secrets. Provide `.env.example` with
placeholder names and explain where each value comes from.

Suggested environment variables: - `NEXT_PUBLIC_SUPABASE_URL` -
`NEXT_PUBLIC_SUPABASE_ANON_KEY` - `SUPABASE_SERVICE_ROLE_KEY` (server
only; never expose to browser) - OAuth credentials only if Google
sign-in is enabled.

## 7. Data model

Design and implement a relational schema with appropriate indexes,
foreign keys, constraints, and Row Level Security. At minimum consider:

-   `profiles`: user id, display name, avatar, preferred locale, created
    timestamp.
-   `rooms`: id, room code, host id, status, locale, settings,
    created/updated timestamps.
-   `room_players`: room id, user id or guest id, team, connection
    state, joined timestamp.
-   `categories`: id, slug, Arabic name, English name, icon, active
    state, sort order.
-   `questions`: id, category id, locale, question text, options,
    correct answer, explanation, difficulty, points, active state.
-   `matches`: id, room id, status, start/end timestamps, winner team.
-   `match_question_states`: match id, question id, state, selected by
    team, resolved timestamp.
-   `scores`: match id, team, points.
-   `match_events`: match id, event type, safe event payload, timestamp.
-   `reports`: reporter, question id, reason, review status.

Important security requirements: - Enable RLS on tables accessible from
clients. - Ordinary clients must not directly update scores or set
correct answers. - Keep answer validation and scoring on trusted
server-side code or secure database functions. - Validate room
membership and active turn for every game action. - Do not send
correct-answer fields to clients until the question is resolved. - Use
transactions or atomic functions for scoring and question state changes.

## 8. Realtime behavior

All players in a room should see synchronized changes: - Player
joined/left and connection state. - Team assignment. - Match start. -
Active category/question. - Timer deadline and question state. - Answer
result and score. - Match completion.

Store a server-side deadline timestamp for each question. Clients should
render a countdown from that deadline rather than independently starting
unrelated timers. Handle reconnects by fetching the current
authoritative room/match state. A disconnected player must not freeze
the match indefinitely.

## 9. Implementation phases

### Phase 0 --- Repository audit

-   Inspect project and identify current stack.
-   Check package scripts, linting, tests, and deployment setup.
-   Produce a short implementation plan and risks.
-   Do not overwrite working features without a reason.

### Phase 1 --- Foundation and UI

-   Set up Next.js/TypeScript if needed.
-   Establish brand tokens and reusable components.
-   Implement responsive home, auth, create/join room, lobby, board,
    question, and result screens using realistic sample data.
-   Implement Arabic RTL and English LTR correctly.

### Phase 2 --- Backend and private multiplayer

-   Create Supabase schema and migrations.
-   Configure auth and RLS.
-   Implement room creation, joining, team assignment, lobby presence,
    match start.
-   Implement authoritative question selection, timer, answer
    validation, scoring, and final results.
-   Test with multiple browser sessions/devices.

### Phase 3 --- Content and administration

-   Add six starter categories and seed original bilingual questions.
-   Add protected admin content management or documented import
    workflow.
-   Add question reporting and review status.

### Phase 4 --- Stabilization and release

-   Test mobile/desktop, reconnect behavior, race conditions,
    permissions, and invalid inputs.
-   Add basic analytics and error logging without collecting unnecessary
    personal data.
-   Add privacy policy and terms placeholders for owner review.
-   Configure deployment and provide a release checklist.

### Phase 5 --- Post-MVP

Only after private multiplayer is stable: - Public matchmaking. - Global
and seasonal leaderboard. - Friend lists and invitations. - Additional
game modes and lifelines. - Ads and optional paid features. - Native
mobile apps if demand justifies the cost.

## 10. Acceptance criteria

The MVP is not complete until all of the following are true:

-   A user can open the site on a phone and desktop.
-   Arabic layout is RTL and English layout is LTR.
-   A host can create a room and receive a code.
-   At least one other player can join from another browser/device using
    that code.
-   Players can be assigned to two teams.
-   The host can start a match.
-   All clients see the same board, active question, turn, and score.
-   The countdown is based on a server deadline and stays consistent
    after refresh/reconnect.
-   Correct answers award points exactly once.
-   Incorrect and late answers do not award points.
-   Clients cannot alter scores or read hidden correct answers.
-   Used questions cannot be selected again.
-   Match completion displays the correct winner or tie.
-   Invalid room codes, full rooms, unauthorized actions, and network
    failures show understandable messages.
-   Core flows have automated tests or a documented manual test plan.
-   README explains setup, environment variables, migrations, seed data,
    local run, and deployment.

## 11. Budget and cost controls

Target a first usable release under USD 500, excluding the owner's time
and any paid developer labor. Prefer free tiers for development and
early testing. Before enabling any paid service: - Check current pricing
and free-tier limits. - Estimate database, bandwidth, realtime, and
hosting usage. - Set billing alerts or spending limits where
available. - Avoid unnecessary paid APIs and paid design assets. - Do
not promise revenue. Ads should be integrated only after the product is
stable and eligible under the ad provider's policies.

## 12. Monetization --- not a blocker for MVP

Potential future revenue: - Ads between matches or in non-disruptive
lobby/home areas. - Optional premium rooms or cosmetic features. - Paid
themed question packs. - Family/group subscription.

Do not show ads during active question answering. Do not implement
deceptive ad placements or reward mechanics that violate ad network
policies. Keep monetization disabled until owner configures and approves
the provider account.

## 13. Security, privacy, and quality

-   Validate every input on the server.
-   Use authorization checks for host-only and admin-only actions.
-   Rate-limit room-code attempts and sensitive endpoints.
-   Use secure random room codes and prevent collisions.
-   Do not store passwords yourself; use a trusted auth provider.
-   Do not expose service-role keys in client bundles or source control.
-   Avoid collecting exact location or unnecessary personal details.
-   Add moderation/reporting for abusive names and inappropriate
    content.
-   Use original or licensed images, fonts, sounds, and question
    content.
-   Add basic accessibility: keyboard navigation, labels, contrast, and
    focus states.

## 14. Deliverables expected from the agent

At the end, provide: 1. Working source code in the repository. 2.
Database migration files and seed data. 3. `.env.example` with no real
secrets. 4. README with exact setup and run instructions. 5. Test
results and known limitations. 6. Deployment instructions. 7. A list of
owner actions still needed (create Supabase project, configure OAuth,
add domain, etc.). 8. Screenshots of the implemented app, not merely
concept art. 9. A clear statement of which acceptance criteria pass and
which remain incomplete.

## 15. Rules for the agent

-   Implement, do not only describe.
-   Do not fabricate successful test results, deployed URLs,
    credentials, or integrations.
-   Do not commit secrets.
-   Do not silently skip failed requirements; report blockers and
    propose the smallest safe workaround.
-   Prefer a working, secure private-room MVP over a broad but
    nonfunctional feature set.
-   Keep code modular and document important architectural decisions.
-   Ask the owner only when a decision is genuinely blocking or requires
    a paid/external account approval.

## 16. First task to execute now

Begin with **Phase 0: Repository audit**. Then implement **Phase 1:
responsive bilingual UI** and proceed to **Phase 2: private
multiplayer** if the required Supabase credentials are available. If
credentials are not available, complete the local UI and provide exact
setup steps without pretending the backend is connected.

**Definition of success:** Two or more people on separate devices can
join the same LAABHA room, play a complete synchronized quiz match, and
see correct final scores.
