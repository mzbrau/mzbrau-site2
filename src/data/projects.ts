export interface Project {
  id: string;
  name: string;
  kicker: string;
  tagline: string;
  description: string;
  websiteUrl: string;
  githubUrl?: string;
  screenshots: { src: string; alt: string }[];
  motivation: string;
  features: string[];
}

export const projects: Project[] = [
  {
    id: "fig",
    name: "Fig",
    kicker: "Scene II",
    tagline: "Centralized settings for .NET microservices",
    description:
      "Define settings in code and manage them from one place. Fig is a configuration platform for ASP.NET applications, with a client library, API and web interface.",
    websiteUrl: "https://www.figsettings.com/",
    githubUrl: "https://github.com/mzbrau/fig",
    screenshots: [
      {
        src: "./assets/screenshots/fig-1.jpg",
        alt: "Fig web interface showing application settings",
      },
      {
        src: "./assets/screenshots/fig-2.jpg",
        alt: "Fig setting history comparing values across versions",
      },
    ],
    motivation:
      "Fig replaces scattered appsettings.json files with a single place to manage configuration across services, without restarting applications after a change.",
    features: [
      "Settings defined in code, with the class acting as the schema",
      "Clients pick up saved values on their next poll",
      "History, diffs and audit of configuration changes",
      "Secrets stay masked and encrypted at rest",
      "Apache 2.0 licensed, with Aspire support",
    ],
  },
  {
    id: "timetrove",
    name: "TimeTrove",
    kicker: "Scene III",
    tagline: "Local-first time tracking for developers",
    description:
      "A time tracker that sits in a small bar on your screen, asks where idle time went instead of guessing, and turns the week into a timesheet.",
    websiteUrl: "https://www.timetrove.dev/",
    githubUrl: "https://github.com/mzbrau/timetrove",
    screenshots: [
      {
        src: "./assets/screenshots/timetrove-1.jpg",
        alt: "TimeTrove tasks overview",
      },
      {
        src: "./assets/screenshots/timetrove-2.jpg",
        alt: "TimeTrove day timeline for editing tracked entries",
      },
    ],
    motivation:
      "TimeTrove is built around an actual workday: quick task switching, honest idle prompts, and a weekly grid that can be copied into a timesheet.",
    features: [
      "Always-visible tracker bar with the current task and daily total",
      "Gap attribution when you return after idle time",
      "Monday-start timesheet with CSV export",
      "Insights across a week, month or year",
      "Data stays in a local SQLite file — no account required",
    ],
  },
  {
    id: "gitdelta",
    name: "GitDelta",
    kicker: "Scene IV",
    tagline: "Review code, not just diffs",
    description:
      "A fast, cross-platform Git client focused on code review, with side-by-side diffs, pull request workflows and optional AI briefings.",
    websiteUrl: "https://www.gitdelta.com/",
    githubUrl: "https://github.com/mzbrau/git-delta",
    screenshots: [
      {
        src: "./assets/screenshots/gitdelta-1.jpg",
        alt: "GitDelta main window with file list and diff viewer",
      },
      {
        src: "./assets/screenshots/gitdelta-2.jpg",
        alt: "GitDelta side-by-side diff viewer",
      },
    ],
    motivation:
      "GitDelta is for understanding change: local working copies, commit history and GitHub pull requests, without leaving the desktop client.",
    features: [
      "Unified and side-by-side diffs with syntax highlighting",
      "Stage hunks and lines from the working copy",
      "GitHub inbox, pull requests and review comments",
      "Optional AI change and file briefings",
      "Native desktop app for Windows and macOS",
    ],
  },
  {
    id: "actions-insights",
    name: "Actions Insights",
    kicker: "Scene V",
    tagline: "Turn test results into readable GitHub Actions feedback",
    description:
      "An open-source GitHub Action that parses test result files and presents summaries, pull request comments and reports.",
    websiteUrl: "https://www.ghactionsinsights.com/",
    githubUrl: "https://github.com/mzbrau/actions-insights",
    screenshots: [
      {
        src: "./assets/screenshots/actions-1.jpg",
        alt: "Actions Insights pull request comment with test results",
      },
      {
        src: "./assets/screenshots/actions-2.jpg",
        alt: "Actions Insights workflow summary report",
      },
    ],
    motivation:
      "Failed tests should be visible in the pull request, not buried in thousands of lines of CI log output.",
    features: [
      "Ingests TRX, JUnit, NUnit and xUnit result files",
      "Summarises passes, failures and flakes",
      "Posts contextual comments on pull requests",
      "Interactive reports and workflow summaries",
      "Runs inside GitHub with no extra hosted service",
    ],
  },
  {
    id: "listpilot",
    name: "ListPilot",
    kicker: "Scene VI",
    tagline: "A shopping list that learns your store",
    description:
      "ListPilot groups groceries by category and remembers the order you check items off, so the next list follows your path through the shop.",
    websiteUrl: "https://www.listpilotapp.com/",
    githubUrl: "https://github.com/mzbrau/list-pilot",
    screenshots: [
      {
        src: "./assets/screenshots/listpilot-1.jpg",
        alt: "ListPilot shopping list in dark mode",
      },
      {
        src: "./assets/screenshots/listpilot-2.jpg",
        alt: "ListPilot overview of multiple shopping lists",
      },
    ],
    motivation:
      "Shopping lists should match the way a store is walked, rather than the order items happened to be added.",
    features: [
      "Learns check-off order for each shop",
      "Automatic category grouping",
      "Catalog autocomplete for fast entry",
      "Separate lists and ordering memory per shop",
      "Local storage with no account",
    ],
  },
  {
    id: "notey",
    name: "Notey",
    kicker: "Scene VII",
    tagline: "Minimal note capture for Obsidian vaults",
    description:
      "Notey lives in the system tray. Capture a thought, route it with a slash command, and save a structured markdown note into an existing Obsidian vault.",
    websiteUrl: "https://www.notey-notes.com/",
    githubUrl: "https://github.com/mzbrau/notey",
    screenshots: [
      {
        src: "./assets/screenshots/notey-1.jpg",
        alt: "Notey markdown editor",
      },
      {
        src: "./assets/screenshots/notey-2.jpg",
        alt: "Notey slash commands for routing notes",
      },
    ],
    motivation:
      "Notes are easier to keep when capture is instant and the result lands in the vault already linked, tagged and filed.",
    features: [
      "Global hotkey and tray capture",
      "Slash commands for topics, meetings, tasks and folders",
      "Optional AI formatting into Obsidian markdown",
      "Screen snips with OCR",
      "Vault-wide task panel",
    ],
  },
];

export const projectById = Object.fromEntries(
  projects.map((project) => [project.id, project]),
) as Record<string, Project>;
