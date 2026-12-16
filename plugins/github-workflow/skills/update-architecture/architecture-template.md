# {Project name} architecture

What {project name} is, the parts it is built from, and how they work
together, drawn for someone who has never seen it. This page holds the
design, not its status: [the roadmap]({roadmap link}) holds the plan
and why it comes in that order, and [GitHub]({repo url}/issues) holds
the issues and progress. Where this page and GitHub disagree, GitHub is
current.

Change this page when a component or a process is added, removed, or
changes state, not as issues close. The system context, container,
and component diagrams always show every planned part, and grow as the
plan does. Edits ride on the branch whose change they describe, so this
page can lag GitHub by one pull request.

Drawn as of {YYYY-MM-DD}.

## What it is

{Two or three short paragraphs: the problem, who uses the system and
what they can do with it, and where it runs. Present tense, plain
sentences, the audience's words.}

## How to read the diagrams

The diagrams follow two standards. The system diagrams use the
[C4 model](https://c4model.com/): a *context* level (the system, its
users, and the systems it talks to), a *container* level (each
separately deployed part), and a *component* level (the parts inside
one container). The process diagrams are
[UML sequence diagrams](https://www.omg.org/spec/UML/). All are
[Mermaid](https://mermaid.js.org/) source in this file, so GitHub
renders them, and every change to one is a reviewed diff.

Every part carries its state in its outline, not only its color, so
the state survives a greyscale print and a colorblind reader:

| State | Drawn as | Means |
|---|---|---|
| Complete | solid green outline, filled | On the base branch, and no open issue changes it |
| In progress | dashed amber outline | On the base branch or an open branch, and an open issue still changes it |
| Planned | dotted grey outline, faint text | Not built yet; a phase or an issue plans it |

Things outside the system (its users, other teams' services, vendors,
GitHub) have a plain outline: their state is not this team's. A solid
arrow is an interaction that runs today; a dotted arrow is planned.

## System context

```mermaid
flowchart LR
  classDef complete fill:#e6f4ea,stroke:#1e7e34,stroke-width:2px,color:#000
  classDef inprogress fill:#fff8e1,stroke:#b8860b,stroke-width:2px,stroke-dasharray:6 3,color:#000
  classDef planned fill:#f8f9fa,stroke:#6c757d,stroke-width:1.5px,stroke-dasharray:2 3,color:#6c757d
  classDef external fill:#ffffff,stroke:#444,stroke-width:1px,color:#000

  user(["{User role}"]):::external
  system["<b>{Project name}</b><br/>{one-line purpose}"]:::inprogress
  vendor["{External system}"]:::external

  user -- "{does what}" --> system
  system -. "{planned interaction}" .-> vendor
```

## Containers

```mermaid
flowchart TB
  classDef complete fill:#e6f4ea,stroke:#1e7e34,stroke-width:2px,color:#000
  classDef inprogress fill:#fff8e1,stroke:#b8860b,stroke-width:2px,stroke-dasharray:6 3,color:#000
  classDef planned fill:#f8f9fa,stroke:#6c757d,stroke-width:1.5px,stroke-dasharray:2 3,color:#6c757d
  classDef external fill:#ffffff,stroke:#444,stroke-width:1px,color:#000

  user(["{User role}"]):::external

  subgraph runtime["{Where it runs, e.g. the cloud account}"]
    web["{Web app}<br/><i>{technology}</i>"]:::complete
    db[("{Database}<br/><i>{technology}</i>")]:::complete
    worker["{Background job}<br/><i>{technology}</i>"]:::planned
  end

  user -- "HTTPS" --> web
  web -- "reads and writes" --> db
  worker -. "{planned interaction}" .-> db
```

## Components of {container}

{Only for a container with internal parts worth naming. Delete this
section otherwise.}

```mermaid
flowchart LR
  classDef complete fill:#e6f4ea,stroke:#1e7e34,stroke-width:2px,color:#000
  classDef inprogress fill:#fff8e1,stroke:#b8860b,stroke-width:2px,stroke-dasharray:6 3,color:#000
  classDef planned fill:#f8f9fa,stroke:#6c757d,stroke-width:1.5px,stroke-dasharray:2 3,color:#6c757d
  classDef external fill:#ffffff,stroke:#444,stroke-width:1px,color:#000

  auth["{Auth middleware}"]:::complete
  routes["{Route group}<br/><i>{path prefix}</i>"]:::inprogress

  auth --> routes
```

## Processes

One sequence diagram per process, in the order a user meets them. Each
heading carries the process's state. A process whose work has begun
has its sequence drawn, with guesses marked where the issues have not
settled it. A process whose work has not begun is a placeholder linking
its phase, so the page never draws a design nobody has started.

### {Process name} (complete)

```mermaid
sequenceDiagram
  autonumber
  actor U as {User role}
  participant W as {Web app}
  participant DB as {Database}

  U->>W: {request}
  W->>DB: {query}
  DB-->>W: {result}
  W-->>U: {response}
```

### {Process name} (planned)

{One sentence on what the process will do.} Planned in
[{phase or milestone}]({link}).
