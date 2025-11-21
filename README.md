## n8n AI Workflow Architect

Telegram-first assistant that co-designs n8n workflows from conversational prompts. The application converts a guided briefing into three production-ready artifacts: executable workflow JSON, technical documentation, and an activation playbook.

### ✨ Core Capabilities

- **Guided Dialogue:** Telegram-style assistant that interviews users with slash-inspired prompts and builds persistent memory.
- **Blueprint Editor:** Live form mirrors the conversation so teams can refine answers before export.
- **Artifact Generator:** Produces n8n workflow JSON (nodes + connections), markdown documentation, and rollout instructions in real time.
- **Memory Vault:** Session history is stored locally, making it easy to revisit past automations.
- **Workflow Import:** Attach existing n8n JSON exports to extend or document current automations.

### 🛠️ Stack

- [Next.js App Router](https://nextjs.org/docs/app)
- [TypeScript](https://www.typescriptlang.org/)
- [Tailwind CSS](https://tailwindcss.com/)
- [lucide-react](https://lucide.dev/) icon set

### 🚀 Getting Started

Install dependencies and launch the local development server:

```bash
npm install
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000) to explore the studio.

### 🧪 Local Workflow

- Update the conversational blueprint via the chat panel or editor.
- Import an existing `*.json` export from n8n to fold in current nodes.
- Copy the generated bundle or download a JSON package with documentation.

### 📦 Deployment

The project is optimized for Vercel. When you're ready to ship:

```bash
vercel deploy --prod --yes --name agentic-da9f8cb8
```

Ensure the `VERCEL_TOKEN` environment variable is available in your shell.
