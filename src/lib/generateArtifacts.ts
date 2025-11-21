export type Answer = {
  questionId: string;
  question: string;
  content: string;
};

export type WorkflowImport = {
  name?: string;
  description?: string;
  nodes?: unknown[];
  connections?: Record<string, unknown>;
};

export type GeneratedArtifacts = {
  workflowJson: string;
  documentation: string;
  instructions: string;
  workflow: Record<string, unknown>;
};

const DEFAULT_NODE_TYPES = {
  webhook: {
    type: "n8n-nodes-base.webhook",
    name: "Webhook Trigger",
    description: "Receives inbound HTTP requests to start the workflow.",
  },
  schedule: {
    type: "n8n-nodes-base.cron",
    name: "Schedule Trigger",
    description: "Runs the workflow on a defined schedule.",
  },
  telegram: {
    type: "n8n-nodes-base.telegramTrigger",
    name: "Telegram Trigger",
    description: "Listens for incoming messages in Telegram.",
  },
  manual: {
    type: "n8n-nodes-base.manualTrigger",
    name: "Manual Trigger",
    description: "Kickstarts the workflow manually while designing.",
  },
};

const ACTION_NODE_DEFAULT = {
  type: "n8n-nodes-base.httpRequest",
  typeVersion: 1,
};

const NOTIFICATION_NODE_DEFAULT = {
  type: "n8n-nodes-base.telegram",
  typeVersion: 1,
};

const sanitize = (value?: string) =>
  value?.replace(/\s+/g, " ").trim() ?? "";

const parseList = (value?: string) => {
  if (!value) return [];
  return value
    .split(/\n|,|;/)
    .map((item) => sanitize(item))
    .filter(Boolean);
};

const selectTrigger = (triggerDescription: string) => {
  const normalized = triggerDescription.toLowerCase();

  if (normalized.includes("telegram")) return DEFAULT_NODE_TYPES.telegram;
  if (normalized.includes("http") || normalized.includes("webhook"))
    return DEFAULT_NODE_TYPES.webhook;
  if (
    normalized.includes("daily") ||
    normalized.includes("every") ||
    normalized.includes("cron") ||
    normalized.includes("schedule")
  )
    return DEFAULT_NODE_TYPES.schedule;

  return DEFAULT_NODE_TYPES.manual;
};

const buildNodeId = (label: string, index: number) =>
  `${label.replace(/[^a-zA-Z0-9]/g, "")}-${index}`;

const createPosition = (x: number, y: number) => [x * 260, y * 180] as [
  number,
  number
];

const buildActionNodes = (actions: string[]) =>
  actions.map((action, index) => ({
    id: buildNodeId("Action", index),
    parameters: {
      description: action,
      method: "POST",
    },
    name: `Action ${index + 1}`,
    type: ACTION_NODE_DEFAULT.type,
    typeVersion: ACTION_NODE_DEFAULT.typeVersion,
    position: createPosition(index + 1, 1),
  }));

const buildNotificationNodes = (notifications: string[], offset: number) =>
  notifications.map((notification, index) => ({
    id: buildNodeId("Notification", index),
    parameters: {
      additionalFields: {
        message: notification,
      },
    },
    name: `Notify ${index + 1}`,
    type: NOTIFICATION_NODE_DEFAULT.type,
    typeVersion: NOTIFICATION_NODE_DEFAULT.typeVersion,
    position: createPosition(offset + index + 1, 2),
  }));

const createConnections = (
  triggerName: string,
  actionNames: string[],
  notificationNames: string[]
) => {
  const connections: Record<string, unknown> = {};

  if (actionNames.length === 0 && notificationNames.length === 0) {
    return connections;
  }

  if (actionNames.length === 0) {
    connections[triggerName] = {
      main: [
        notificationNames.map((name) => ({
          node: name,
          type: "main",
          index: 0,
        })),
      ],
    };

    return connections;
  }

  connections[triggerName] = {
    main: [
      [
        {
          node: actionNames[0],
          type: "main",
          index: 0,
        },
      ],
    ],
  };

  actionNames.forEach((name, index) => {
    if (index === actionNames.length - 1 && notificationNames.length > 0) {
      connections[name] = {
        main: [
          notificationNames.map((notificationName) => ({
            node: notificationName,
            type: "main",
            index: 0,
          })),
        ],
      };
      return;
    }

    if (index < actionNames.length - 1) {
      connections[name] = {
        main: [
          [
            {
              node: actionNames[index + 1],
              type: "main",
              index: 0,
            },
          ],
        ],
      };
    }
  });

  return connections;
};

const compileDocumentation = (
  name: string,
  goal: string,
  trigger: string,
  dataSources: string[],
  actions: string[],
  notifications: string[],
  imported?: WorkflowImport
) => {
  const dataSourceList =
    dataSources.length > 0
      ? dataSources.map((source) => `- ${source}`).join("\n")
      : "- Not specified";

  const actionList =
    actions.length > 0
      ? actions
          .map((action, index) => `${index + 1}. ${action}`)
          .join("\n")
      : "1. Describe each automation step you expect.\n";

  const notificationList =
    notifications.length > 0
      ? notifications.map((item) => `- ${item}`).join("\n")
      : "- Define who needs to know about the workflow outcomes.\n";

  const importedSection = imported
    ? `\n### Imported Workflow Context\n- Source Name: ${imported.name ?? "Unknown"}\n- Description: ${
        imported.description ?? "Not provided"
      }\n- Existing Nodes: ${
        Array.isArray(imported.nodes) ? imported.nodes.length : 0
      }\n`
    : "";

  return `## ${name}\n\n**Goal**\n${goal || "Summarize the automation problem this workflow solves."}\n\n**Trigger**\n${trigger ||
    "Define what event starts this workflow."}\n\n**Connected Services**\n${dataSourceList}\n\n**Automation Flow**\n${actionList}\n\n**Notifications**\n${notificationList}\n${importedSection}`.trim();
};

const compileInstructions = (
  trigger: string,
  actions: string[],
  notifications: string[]
) => {
  const lines: string[] = [
    "1. Review the trigger configuration and ensure the source system is connected.",
  ];

  if (actions.length > 0) {
    lines.push(
      "2. Configure the action nodes in n8n with the required credentials and payload mappings."
    );
  } else {
    lines.push("2. Define the required action nodes inside n8n.");
  }

  lines.push(
    "3. Test the workflow using the built-in execution preview to validate data flow."
  );

  if (notifications.length > 0) {
    lines.push(
      "4. Confirm the notification recipients and personalize the message templates."
    );
  } else {
    lines.push("4. Add a notification step to inform stakeholders on completion.");
  }

  lines.push("5. Activate the workflow and monitor the first few runs for reliability.");

  return lines.join("\n");
};

const truncate = (value: string, max = 60) =>
  value.length > max ? `${value.slice(0, max)}…` : value;

export const generateArtifacts = (
  answers: Answer[],
  imported?: WorkflowImport
): GeneratedArtifacts => {
  const answerMap = new Map(answers.map((item) => [item.questionId, item]));

  const goal = sanitize(answerMap.get("goal")?.content) || "Untitled automation";
  const triggerDescription = sanitize(
    answerMap.get("trigger")?.content
  );
  const dataSources = parseList(
    answerMap.get("dataSources")?.content
  );
  const actionDescriptions = parseList(
    answerMap.get("actions")?.content
  );
  const notificationTargets = parseList(
    answerMap.get("notifications")?.content
  );

  const triggerNode = selectTrigger(triggerDescription);

  const trigger = {
    id: buildNodeId(triggerNode.name, 0),
    name: triggerNode.name,
    type: triggerNode.type,
    typeVersion: 1,
    position: createPosition(0, 0),
    parameters: {
      description: triggerNode.description,
      ...(triggerNode.type === DEFAULT_NODE_TYPES.schedule.type && {
        rule: {
          frequency: "hour",
        },
      }),
    },
  };

  const actionNodes = buildActionNodes(actionDescriptions);
  const notificationNodes = buildNotificationNodes(
    notificationTargets,
    actionNodes.length
  );

  const workflowNodes = [
    trigger,
    ...actionNodes,
    ...notificationNodes,
    ...(Array.isArray(imported?.nodes) ? imported!.nodes : []),
  ];

  const connections = createConnections(
    trigger.name,
    actionNodes.map((node) => node.name),
    notificationNodes.map((node) => node.name)
  );

  const workflow = {
    name: truncate(`AI Architect • ${goal}`),
    notesInFlow: true,
    versionId: "1",
    active: false,
    nodes: workflowNodes,
    connections,
    settings: {
      timezone: "UTC",
    },
    meta: {
      generatedBy: "n8n AI Workflow Architect",
      generatedAt: new Date().toISOString(),
      sources: dataSources,
    },
  };

  const documentation = compileDocumentation(
    workflow.name,
    goal,
    triggerDescription || triggerNode.description,
    dataSources,
    actionDescriptions,
    notificationTargets,
    imported
  );

  const instructions = compileInstructions(
    triggerDescription || triggerNode.description,
    actionDescriptions,
    notificationTargets
  );

  return {
    workflowJson: JSON.stringify(workflow, null, 2),
    documentation,
    instructions,
    workflow,
  };
};

