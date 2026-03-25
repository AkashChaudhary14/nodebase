# Nodebase HLD for Interviews/Presentations

## 1) Problem and Platform Responsibilities

Nodebase is an automation platform for building AI-enabled workflows that connect user-triggered events to external actions through reliable, observable, and secure execution.  
At a high level, the platform must:

- Provide a visual workflow authoring experience.
- Store workflow definitions and versions safely.
- Execute workflow DAGs asynchronously with retries.
- Integrate with AI providers, trigger sources, and action destinations.
- Protect credentials, sessions, and webhook boundaries.

---

## 2) Primary High-Level Architecture (HLD)

```mermaid
flowchart LR
  subgraph clientLayer [Client Layer]
    webApp["Next.js Web App"]
    workflowEditor["Workflow Editor (React Flow)"]
    dashboard["Dashboard (Runs, Status, Billing)"]
    webApp --> workflowEditor
    webApp --> dashboard
  end

  subgraph platformCore [Platform Core]
    apiGateway["tRPC API Layer"]
    authService["Auth Service (OAuth + Session)"]
    workflowService["Workflow Service"]
    executionService["Execution Service"]
    integrationService["Integration Service"]
    credentialService["Credential Service"]
    apiGateway --> authService
    apiGateway --> workflowService
    apiGateway --> executionService
    apiGateway --> integrationService
    apiGateway --> credentialService
  end

  subgraph asyncEngine [Async Engine]
    eventBus["Event Ingress (workflow.triggered)"]
    orchestration["Inngest Orchestrator"]
    nodeRunner["Node Step Runner"]
    retryHandler["Retry + Idempotency Guard"]
    eventBus --> orchestration
    orchestration --> nodeRunner
    nodeRunner --> retryHandler
    retryHandler --> nodeRunner
  end

  subgraph dataStores [Data Stores]
    postgres["PostgreSQL (Prisma Models)"]
    objectLogs["Execution Logs/Snapshots Store"]
    secretsVault["Encrypted Credentials Store"]
  end

  subgraph externalSystems [External Integrations]
    triggerSources["Trigger Sources (Webhook, Stripe, Forms)"]
    aiProviders["AI Providers (OpenAI, Claude, Gemini)"]
    actionTargets["Action Targets (Slack, Discord, Email)"]
  end

  subgraph observability [Observability]
    sentry["Sentry Errors + Performance"]
    metricsPipeline["Metrics (Latency, Cost, Success Rate)"]
  end

  webApp --> apiGateway
  triggerSources --> eventBus

  workflowService --> postgres
  executionService --> postgres
  integrationService --> postgres
  credentialService --> secretsVault
  orchestration --> postgres
  nodeRunner --> objectLogs

  nodeRunner --> aiProviders
  nodeRunner --> actionTargets

  apiGateway --> sentry
  orchestration --> sentry
  nodeRunner --> metricsPipeline
  executionService --> metricsPipeline
```

### Key Boundary Notes

- **Control plane:** Web app + tRPC for authoring, config, credentials, and run inspection.
- **Execution plane:** Event ingress + orchestrator + step runner for asynchronous runtime.
- **Security boundary:** Secrets are encrypted and only resolved server-side at execution time.
- **Observability boundary:** Errors, traces, and cost/latency metrics are emitted from both API and runtime paths.

---

## 3) Workflow Runtime Lifecycle (Execution View)

```mermaid
flowchart TD
  triggerEvent["Trigger Received"]
  validateRequest["Validate Signature + AuthZ"]
  createExecution["Create Execution Record (status=queued)"]
  emitEvent["Emit workflow.triggered"]
  startFunction["Inngest Function Starts"]
  loadDefinition["Load Workflow Version + DAG"]
  topoSort["Topological Sort Nodes"]
  initContext["Initialize Execution Context JSON"]
  executeNode["Execute Next Ready Node"]
  persistStep["Persist Step Output + Logs"]
  updateContext["Merge Output into Context"]
  checkBranching["Evaluate Branch/Condition"]
  hasMoreNodes{"More Runnable Nodes?"}
  nodeFailed{"Node Failed?"}
  retryPolicy["Apply Retry Policy + Backoff"]
  markFailed["Mark Execution Failed"]
  markSuccess["Mark Execution Succeeded"]

  triggerEvent --> validateRequest
  validateRequest --> createExecution
  createExecution --> emitEvent
  emitEvent --> startFunction
  startFunction --> loadDefinition
  loadDefinition --> topoSort
  topoSort --> initContext
  initContext --> executeNode
  executeNode --> nodeFailed
  nodeFailed -->|No| persistStep
  nodeFailed -->|Yes| retryPolicy
  retryPolicy --> executeNode
  retryPolicy --> markFailed
  persistStep --> updateContext
  updateContext --> checkBranching
  checkBranching --> hasMoreNodes
  hasMoreNodes -->|Yes| executeNode
  hasMoreNodes -->|No| markSuccess
```

### Runtime Guarantees

- **Deterministic ordering:** DAG topological ordering enforces dependency correctness.
- **Isolation:** Each node executes as an independent step with persisted state.
- **Resilience:** Retries/backoff and idempotency guard reduce duplicate side effects.
- **Traceability:** Step-level output snapshots and logs support debugging and replay analysis.

---

## 4) Control Flow vs Data Flow

```mermaid
flowchart LR
  subgraph controlPlane [Control Plane]
    uiControl["UI Actions (Create/Edit/Publish Workflow)"]
    apiControl["tRPC Routers (workflowRouter, integrationRouter)"]
    dbControl["Workflow + Integration + Version Tables"]
  end

  subgraph executionPlane [Execution Plane]
    triggerInput["Trigger Input"]
    eventRuntime["Runtime Event (workflow.triggered)"]
    runnerExec["Orchestrator + Step Runner"]
    dbExec["Execution + ExecutionStep Tables"]
  end

  subgraph externalPlane [External Plane]
    aiOut["LLM Providers"]
    actionOut["Action APIs"]
  end

  uiControl --> apiControl
  apiControl --> dbControl
  triggerInput --> eventRuntime
  eventRuntime --> runnerExec
  runnerExec --> dbExec
  runnerExec --> aiOut
  runnerExec --> actionOut
  dbControl --> runnerExec
```

### How to Explain This Slide

- **Control plane answers:** "What should run and with which configuration?"
- **Execution plane answers:** "What is running now, and what happened at each step?"
- **External plane answers:** "Which third-party systems are invoked by AI and action nodes?"
- This separation improves maintainability, reliability, and future multi-tenant scaling.

---

## 5) Reliability, Security, and Observability Design Choices

### Reliability

- Event-driven execution decouples user latency from workflow runtime duration.
- Step persistence enables partial progress tracking and safer retries.
- Execution status transitions (`queued`, `running`, `failed`, `succeeded`) make lifecycle explicit.
- Idempotency keys per step reduce duplicate external side effects.

### Security

- Credentials are encrypted at rest and never exposed to client runtime.
- Webhook inputs are signature-validated before execution starts.
- Session-based protected procedures gate all user/workspace resources.
- Input validation and rate limits reduce abuse and malformed payload risk.

### Observability

- Step-level logs and context snapshots are written per execution.
- Sentry captures API/runtime exceptions and performance traces.
- Cost and latency metrics enable AI usage governance and plan enforcement.

---

## 6) 5-10 Minute Interview Talk Track

### Suggested Script

1. **Context (30-45s):**  
   "Nodebase is an AI automation platform where users visually compose workflows and run them against external systems. The core challenge is balancing flexibility with reliable asynchronous execution."

2. **HLD Walkthrough (2-3m):**  
   "On the left is the client and control plane: users build workflows in the editor, saved through typed APIs. On the right is the execution plane: triggers emit runtime events, orchestrator runs the DAG step-by-step, and each step persists output for traceability."

3. **Runtime Mechanics (2m):**  
   "At trigger time we validate request authenticity, create an execution record, load the workflow version, topologically sort nodes, and execute ready nodes. After each node we persist logs and outputs into a shared context object. Failures follow retry/backoff rules, then terminally fail if needed."

4. **Tradeoffs (1-2m):**  
   "This design favors reliability and debuggability over lowest raw latency. Persisting every step adds I/O, but gives replayability, observability, and safer retries. Event-driven orchestration also keeps API responsiveness high."

5. **Scaling/Future (1m):**  
   "Next scaling steps are multi-tenant isolation, stronger execution quotas, workflow version rollback, and a node marketplace. The architecture already separates control and execution planes, so these can evolve independently."

---

## 7) Q&A Prompts You Can Handle Easily

- **Why event-driven?**  
  Better UX/API latency and fault isolation for long-running workflows.

- **How do you prevent duplicate actions?**  
  Step-level idempotency keys + retry policy + persisted execution state.

- **How do you debug failed runs?**  
  Execution and step records, context snapshots, and centralized error tracing.

- **How do you secure API keys?**  
  Encrypted server-side storage and runtime-only decryption in trusted services.

