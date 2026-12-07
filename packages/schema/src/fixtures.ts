import type { AppSchema } from "./app";

const tx = (title: string, amount: number, type: string, category: string, account: string, days: number) => ({
  title,
  amount,
  type,
  category,
  account,
  date: `$daysAgo:${days}`,
});

export function dashboardSchema(name = "Money Overview"): AppSchema {
  return {
    schemaVersion: 2,
    app: {
      name,
      initialScreen: "dashboard",
      theme: { primary: "#1F6F5C", radius: 12, mode: "auto" },
      navigation: { type: "tabs", tabs: ["dashboard", "transactions"] },
    },
    dataSources: [
      {
        id: "transactions",
        provider: "sqlite",
        fields: [
          { name: "title", type: "text", required: true },
          { name: "amount", type: "number", required: true },
          { name: "type", type: "text" },
          { name: "category", type: "text" },
          { name: "account", type: "text" },
          { name: "date", type: "date" },
        ],
        seed: [
          tx("Salary", 8_500_000, "Income", "Salary", "Bank", 29),
          tx("Rent", 1_800_000, "Expense", "Housing", "Bank", 28),
          tx("Groceries", 950_000, "Expense", "Food", "Bank", 25),
          tx("Fuel", 150_000, "Expense", "Transport", "Cash", 22),
          tx("Freelance project", 2_500_000, "Income", "Freelance", "E-wallet", 20),
          tx("Lunch", 65_000, "Expense", "Food", "E-wallet", 18),
          tx("Internet", 350_000, "Expense", "Bills", "Bank", 15),
          tx("Electricity", 420_000, "Expense", "Bills", "Bank", 14),
          tx("Coffee", 45_000, "Expense", "Food", "Cash", 12),
          tx("Ride hailing", 38_000, "Expense", "Transport", "E-wallet", 10),
          tx("Sold used items", 600_000, "Income", "Other", "Cash", 8),
          tx("Books", 120_000, "Expense", "Fun", "E-wallet", 6),
          tx("Cinema", 100_000, "Expense", "Fun", "E-wallet", 4),
          tx("Vegetables", 85_000, "Expense", "Food", "Cash", 2),
          tx("Phone credit", 50_000, "Expense", "Bills", "E-wallet", 1),
        ],
      },
    ],
    screens: [
      {
        id: "dashboard",
        title: "Dashboard",
        icon: "pie-chart-outline",
        root: {
          type: "stack",
          props: { gap: 16 },
          children: [
            {
              type: "grid",
              props: { columns: 2, tabletColumns: 4 },
              children: [
                {
                  type: "statCard",
                  source: "transactions",
                  props: { title: "Income", field: "amount", where: { type: "Income" }, format: "currency", icon: "arrow-down-circle", color: "#0F8A5F" },
                },
                {
                  type: "statCard",
                  source: "transactions",
                  props: { title: "Expense", field: "amount", where: { type: "Expense" }, format: "currency", icon: "arrow-up-circle", color: "#C2410C" },
                },
                {
                  type: "statCard",
                  source: "transactions",
                  props: { title: "Transactions", aggregate: "count", icon: "receipt-outline" },
                },
                {
                  type: "statCard",
                  source: "transactions",
                  props: { title: "Average", field: "amount", aggregate: "avg", format: "currency", icon: "analytics-outline" },
                },
              ],
            },
            {
              type: "areaChart",
              source: "transactions",
              props: {
                title: "Balance, last 30 days",
                subtitle: "Income minus expenses, running total",
                xField: "date",
                yField: "amount",
                signField: "type",
                negativeWhen: "Expense",
                cumulative: true,
                lastDays: 30,
              },
            },
            {
              type: "donutChart",
              source: "transactions",
              props: { title: "Where income lands", labelField: "account", valueField: "amount", where: { type: "Income" }, format: "currency" },
            },
            {
              type: "barChart",
              source: "transactions",
              props: { title: "Spending by category", labelField: "category", valueField: "amount", where: { type: "Expense" } },
            },
            {
              type: "barChart",
              source: "transactions",
              props: {
                title: "Monthly cash flow",
                labelField: "date",
                dateBucket: "month",
                valueField: "amount",
                seriesField: "type",
                seriesColors: { Income: "#1F6F5C", Expense: "#B5523B" },
              },
            },
          ],
        },
      },
      {
        id: "transactions",
        title: "Transactions",
        icon: "list-outline",
        root: {
          type: "stack",
          children: [
            { type: "button", props: { label: "Add transaction" }, onPress: { action: "navigate", screen: "add" } },
            {
              type: "list",
              source: "transactions",
              item: {
                type: "card",
                children: [
                  {
                    type: "row",
                    props: { justify: "space-between" },
                    children: [
                      { type: "text", props: { text: "$item.title", variant: "subtitle" } },
                      { type: "badge", props: { text: "$item.type" } },
                    ],
                  },
                  { type: "text", props: { text: "$item.amount" } },
                  { type: "text", props: { text: "$item.date", variant: "caption" } },
                ],
              },
            },
          ],
        },
      },
      {
        id: "add",
        title: "Add transaction",
        root: {
          type: "form",
          props: { initial: { type: "Expense", account: "Cash" } },
          children: [
            { type: "input", props: { name: "title", label: "Title" } },
            { type: "input", props: { name: "amount", label: "Amount", keyboard: "number" } },
            { type: "select", props: { name: "type", label: "Type", options: ["Income", "Expense"] } },
            { type: "select", props: { name: "account", label: "Account", options: ["Cash", "Bank", "E-wallet"] } },
            { type: "input", props: { name: "category", label: "Category" } },
            { type: "input", props: { name: "date", label: "Date (YYYY-MM-DD)" } },
            {
              type: "button",
              props: { label: "Save" },
              onPress: {
                action: "createRecord",
                source: "transactions",
                values: {
                  title: "$form.title",
                  amount: "$form.amount",
                  type: "$form.type",
                  account: "$form.account",
                  category: "$form.category",
                  date: "$form.date",
                },
                goBackAfter: true,
              },
            },
          ],
        },
      },
    ],
  };
}
