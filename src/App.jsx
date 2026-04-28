import React, { useEffect, useState } from 'react';
import {
  Apple,
  Calendar,
  CheckCircle,
  DollarSign,
  PlusCircle,
  Settings2,
  Sparkles,
  Trash2,
  TrendingUp
} from 'lucide-react';
import {
  Cell,
  Pie,
  PieChart as RechartsPieChart,
  ResponsiveContainer,
  Tooltip
} from 'recharts';

const STORAGE_KEY = 'life-hq-tracker-data';
const USDA_SEARCH_URL = 'https://api.nal.usda.gov/fdc/v1/foods/search';
const USDA_DEMO_KEY = 'DEMO_KEY';
const USDA_GENERIC_DATA_TYPES = ['Foundation', 'SR Legacy', 'Survey (FNDDS)'];
const USDA_DATA_TYPE_SCORE = {
  Foundation: 4,
  'SR Legacy': 3,
  'Survey (FNDDS)': 2,
  Branded: 1
};
const PIE_COLORS = ['#ff7a59', '#2ec4b6', '#f4b942', '#7dd3fc', '#f472b6', '#94a3b8'];

const defaultSettings = {
  dailyCalorieGoal: 2000,
  dailyExpenseLimit: 75,
  calorieApiKey: ''
};

const defaultTracker = {
  calories: [],
  expenses: [],
  tasks: [],
  settings: defaultSettings
};

const defaultCalorieForm = {
  food: '',
  calories: '',
  meal: 'breakfast',
  calorieSource: ''
};

const defaultExpenseForm = {
  description: '',
  amount: '',
  category: 'food'
};

const defaultTaskForm = {
  text: '',
  priority: 'medium'
};

const tabs = [
  { id: 'dashboard', label: 'Dashboard', icon: TrendingUp },
  { id: 'calories', label: 'Meals', icon: Apple },
  { id: 'expenses', label: 'Expenses', icon: DollarSign },
  { id: 'tasks', label: 'Tasks', icon: CheckCircle },
  { id: 'settings', label: 'Settings', icon: Settings2 }
];

const mealOptions = [
  { value: 'breakfast', label: 'Breakfast' },
  { value: 'lunch', label: 'Lunch' },
  { value: 'dinner', label: 'Dinner' },
  { value: 'snack', label: 'Snack' }
];

const expenseOptions = [
  { value: 'food', label: 'Food & dining' },
  { value: 'transport', label: 'Transportation' },
  { value: 'shopping', label: 'Shopping' },
  { value: 'bills', label: 'Bills & utilities' },
  { value: 'entertainment', label: 'Entertainment' },
  { value: 'health', label: 'Health & fitness' },
  { value: 'other', label: 'Other' }
];

const priorityOptions = [
  { value: 'low', label: 'Low priority' },
  { value: 'medium', label: 'Medium priority' },
  { value: 'high', label: 'High priority' }
];

const currencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD'
});

function mergeSettings(settings) {
  return {
    dailyCalorieGoal:
      Number(settings?.dailyCalorieGoal) > 0
        ? Number(settings.dailyCalorieGoal)
        : defaultSettings.dailyCalorieGoal,
    dailyExpenseLimit:
      Number(settings?.dailyExpenseLimit) > 0
        ? Number(settings.dailyExpenseLimit)
        : defaultSettings.dailyExpenseLimit,
    calorieApiKey: typeof settings?.calorieApiKey === 'string' ? settings.calorieApiKey : ''
  };
}

function loadTrackerState() {
  if (typeof window === 'undefined') {
    return defaultTracker;
  }

  try {
    const rawValue = window.localStorage.getItem(STORAGE_KEY);

    if (!rawValue) {
      const legacyCalories = JSON.parse(window.localStorage.getItem('calories') ?? '[]');
      const legacyExpenses = JSON.parse(window.localStorage.getItem('expenses') ?? '[]');
      const legacyTasks = JSON.parse(window.localStorage.getItem('tasks') ?? '[]');

      return {
        calories: Array.isArray(legacyCalories) ? legacyCalories : [],
        expenses: Array.isArray(legacyExpenses) ? legacyExpenses : [],
        tasks: Array.isArray(legacyTasks) ? legacyTasks : [],
        settings: defaultSettings
      };
    }

    const parsedValue = JSON.parse(rawValue);

    return {
      calories: Array.isArray(parsedValue?.calories) ? parsedValue.calories : [],
      expenses: Array.isArray(parsedValue?.expenses) ? parsedValue.expenses : [],
      tasks: Array.isArray(parsedValue?.tasks) ? parsedValue.tasks : [],
      settings: mergeSettings(parsedValue?.settings)
    };
  } catch {
    return defaultTracker;
  }
}

function createEntryId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }

  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function getTodayKey() {
  return new Date().toISOString().slice(0, 10);
}

function normalizeDateKey(dateValue) {
  if (!dateValue) {
    return '';
  }

  if (/^\d{4}-\d{2}-\d{2}$/.test(dateValue)) {
    return dateValue;
  }

  const parsedDate = new Date(dateValue);

  if (Number.isNaN(parsedDate.getTime())) {
    return '';
  }

  return parsedDate.toISOString().slice(0, 10);
}

function formatDisplayDate(dateValue) {
  const normalizedKey = normalizeDateKey(dateValue);
  const parsedDate = new Date(normalizedKey || dateValue);

  if (Number.isNaN(parsedDate.getTime())) {
    return 'Unknown';
  }

  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric'
  }).format(parsedDate);
}

function getTimestamp(value) {
  return Number(value) || 0;
}

function formatHeaderDate() {
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric'
  }).format(new Date());
}

function labelFromOptions(options, value) {
  return options.find((option) => option.value === value)?.label ?? value;
}

function buildPieData(items, field, amountField, options) {
  const totals = items.reduce((result, item) => {
    const key = item[field];
    const amount = Number(item[amountField]) || 0;

    result[key] = (result[key] || 0) + amount;
    return result;
  }, {});

  const data = Object.entries(totals).map(([key, value], index) => ({
    name: labelFromOptions(options, key),
    value,
    color: PIE_COLORS[index % PIE_COLORS.length]
  }));

  if (data.length > 0) {
    return data;
  }

  return [
    {
      name: 'No data yet',
      value: 1,
      color: '#2c4358',
      placeholder: true
    }
  ];
}

function getEnergyCalories(food) {
  const energyMatch = food?.foodNutrients?.find(
    (nutrient) =>
      nutrient?.nutrientId === 1008 ||
      nutrient?.nutrientNumber === '208' ||
      nutrient?.nutrientName === 'Energy'
  );

  const calories = Number(energyMatch?.value);

  if (!Number.isFinite(calories) || calories <= 0) {
    return null;
  }

  return Math.round(calories);
}

function scoreFoodMatch(food, normalizedQuery, queryTokens) {
  const description = String(food?.description ?? '').toLowerCase();
  const descriptionWords = description
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const firstWord = descriptionWords[0] ?? '';
  const penaltyWords = ['dehydrated', 'powder', 'chips', 'pudding', 'split', 'nectar', 'fried'];
  let score = USDA_DATA_TYPE_SCORE[food?.dataType] ?? 0;

  if (description === normalizedQuery) {
    score += 20;
  }

  if (description.startsWith(normalizedQuery)) {
    score += 12;
  }

  if (description.includes(normalizedQuery)) {
    score += 8;
  }

  if (
    firstWord === normalizedQuery ||
    firstWord === `${normalizedQuery}s` ||
    normalizedQuery === `${firstWord}s`
  ) {
    score += 18;
  }

  if (descriptionWords.includes('raw')) {
    score += 6;
  }

  score += queryTokens.filter((token) => description.includes(token)).length;
  score -= Math.max(descriptionWords.length - queryTokens.length, 0);
  score -= penaltyWords.filter(
    (word) => descriptionWords.includes(word) && !queryTokens.includes(word)
  ).length * 5;

  return score;
}

async function searchUsdaFoods(query, apiKey, dataTypes) {
  const requestBody = {
    query,
    pageSize: 6
  };

  if (Array.isArray(dataTypes) && dataTypes.length > 0) {
    requestBody.dataType = dataTypes;
  }

  const response = await fetch(`${USDA_SEARCH_URL}?api_key=${encodeURIComponent(apiKey)}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(requestBody)
  });

  if (!response.ok) {
    throw new Error('The calorie lookup is unavailable right now. You can still type the calories manually.');
  }

  const data = await response.json();

  return Array.isArray(data?.foods) ? data.foods : [];
}

async function lookupCaloriesFromUsda(query, apiKey) {
  const normalizedQuery = query.trim().toLowerCase();
  const queryTokens = normalizedQuery.split(/\s+/).filter(Boolean);
  const preferredFoods = await searchUsdaFoods(query, apiKey, USDA_GENERIC_DATA_TYPES);
  const foods = preferredFoods.length > 0 ? preferredFoods : await searchUsdaFoods(query, apiKey);

  const bestMatch = foods
    .map((food) => ({
      food,
      calories: getEnergyCalories(food),
      score: scoreFoodMatch(food, normalizedQuery, queryTokens)
    }))
    .filter((item) => Number.isFinite(item.calories))
    .sort((left, right) => {
      if (right.score !== left.score) {
        return right.score - left.score;
      }

      return String(left.food.description ?? '').length - String(right.food.description ?? '').length;
    })[0];

  if (!bestMatch) {
    throw new Error('No calorie estimate was found for that food. Try a more specific food name or type the calories manually.');
  }

  return {
    calories: bestMatch.calories,
    description: bestMatch.food.description,
    dataType: bestMatch.food.dataType || 'USDA'
  };
}

function ProgressRing({ label, detail, value, color }) {
  const clampedValue = Math.max(0, Math.min(value, 100));

  return (
    <div className="progress-ring-card">
      <div
        className="progress-ring"
        style={{
          '--progress': `${clampedValue}%`,
          '--ring-color': color
        }}
      >
        <div className="progress-ring__inner">
          <span className="progress-ring__value">{Math.round(clampedValue)}%</span>
        </div>
      </div>
      <div>
        <h3>{label}</h3>
        <p>{detail}</p>
      </div>
    </div>
  );
}

function ChartPanel({ title, subtitle, data, unit }) {
  return (
    <section className="panel chart-panel">
      <div className="panel-heading">
        <div>
          <p className="eyebrow">Breakdown</p>
          <h2>{title}</h2>
        </div>
        <p className="panel-copy">{subtitle}</p>
      </div>

      <div className="chart-frame">
        <ResponsiveContainer width="100%" height={280}>
          <RechartsPieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius={72}
              outerRadius={106}
              paddingAngle={data[0]?.placeholder ? 0 : 3}
              animationDuration={700}
            >
              {data.map((entry, index) => (
                <Cell
                  key={`${entry.name}-${index}`}
                  fill={entry.color}
                  opacity={entry.placeholder ? 0.45 : 1}
                />
              ))}
            </Pie>
            <Tooltip
              formatter={(value, _name, item) => {
                if (item?.payload?.placeholder) {
                  return ['Waiting for your first entry', 'Status'];
                }

                return [
                  unit === 'currency'
                    ? currencyFormatter.format(value)
                    : `${Math.round(Number(value))} kcal`,
                  'Total'
                ];
              }}
              contentStyle={{
                borderRadius: 8,
                border: '1px solid rgba(148, 163, 184, 0.25)',
                background: '#112434',
                color: '#f4f7fb'
              }}
            />
          </RechartsPieChart>
        </ResponsiveContainer>
      </div>

      <div className="legend-grid">
        {data.map((entry) => (
          <div className="legend-item" key={entry.name}>
            <span
              className="legend-swatch"
              style={{ backgroundColor: entry.color, opacity: entry.placeholder ? 0.45 : 1 }}
            />
            <div>
              <strong>{entry.name}</strong>
              <p>
                {entry.placeholder
                  ? 'Waiting for your first entry'
                  : unit === 'currency'
                  ? currencyFormatter.format(entry.value)
                  : `${Math.round(entry.value)} kcal`}
              </p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function MetricTile({ icon: Icon, label, value, detail, accent }) {
  return (
    <section className={`metric-tile ${accent}`}>
      <div className="metric-tile__header">
        <span className="metric-tile__icon">
          <Icon size={18} />
        </span>
        <span className="metric-tile__label">{label}</span>
      </div>
      <strong className="metric-tile__value">{value}</strong>
      <p className="metric-tile__detail">{detail}</p>
    </section>
  );
}

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [tracker, setTracker] = useState(loadTrackerState);
  const [calorieForm, setCalorieForm] = useState(defaultCalorieForm);
  const [expenseForm, setExpenseForm] = useState(defaultExpenseForm);
  const [taskForm, setTaskForm] = useState(defaultTaskForm);
  const [settingsForm, setSettingsForm] = useState({
    dailyCalorieGoal: String(defaultSettings.dailyCalorieGoal),
    dailyExpenseLimit: String(defaultSettings.dailyExpenseLimit),
    calorieApiKey: defaultSettings.calorieApiKey
  });
  const [notice, setNotice] = useState({ section: '', tone: '', text: '' });
  const [calorieLookupState, setCalorieLookupState] = useState({
    status: 'idle',
    text: ''
  });

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(tracker));
  }, [tracker]);

  useEffect(() => {
    setSettingsForm({
      dailyCalorieGoal: String(tracker.settings.dailyCalorieGoal),
      dailyExpenseLimit: String(tracker.settings.dailyExpenseLimit),
      calorieApiKey: tracker.settings.calorieApiKey
    });
  }, [
    tracker.settings.calorieApiKey,
    tracker.settings.dailyCalorieGoal,
    tracker.settings.dailyExpenseLimit
  ]);

  useEffect(() => {
    if (!notice.text) {
      return undefined;
    }

    const timer = window.setTimeout(() => {
      setNotice({ section: '', tone: '', text: '' });
    }, 2600);

    return () => window.clearTimeout(timer);
  }, [notice]);

  const settings = tracker.settings;
  const todayKey = getTodayKey();
  const todayCalories = tracker.calories
    .filter((entry) => normalizeDateKey(entry.date) === todayKey)
    .reduce((sum, entry) => sum + Number(entry.calories || 0), 0);
  const todayExpenses = tracker.expenses
    .filter((entry) => normalizeDateKey(entry.date) === todayKey)
    .reduce((sum, entry) => sum + Number(entry.amount || 0), 0);
  const completedTasks = tracker.tasks.filter((task) => task.completed).length;
  const pendingTasks = tracker.tasks.length - completedTasks;
  const allTimeCalories = tracker.calories.reduce(
    (sum, entry) => sum + Number(entry.calories || 0),
    0
  );
  const allTimeSpending = tracker.expenses.reduce(
    (sum, entry) => sum + Number(entry.amount || 0),
    0
  );

  const oneWeekAgo = new Date();
  oneWeekAgo.setDate(oneWeekAgo.getDate() - 6);
  const weekFloor = oneWeekAgo.toISOString().slice(0, 10);

  const recentActivity = [
    ...tracker.calories.map((entry) => ({
      id: entry.id,
      title: entry.food,
      detail: `${labelFromOptions(mealOptions, entry.meal)} | ${entry.calories} kcal`,
      date: entry.date,
      timestamp: getTimestamp(entry.timestamp),
      type: 'Meal'
    })),
    ...tracker.expenses.map((entry) => ({
      id: entry.id,
      title: entry.description,
      detail: `${labelFromOptions(expenseOptions, entry.category)} | ${currencyFormatter.format(
        Number(entry.amount || 0)
      )}`,
      date: entry.date,
      timestamp: getTimestamp(entry.timestamp),
      type: 'Expense'
    })),
    ...tracker.tasks.map((entry) => ({
      id: entry.id,
      title: entry.text,
      detail: `${labelFromOptions(priorityOptions, entry.priority)} | ${
        entry.completed ? 'Done' : 'Open'
      }`,
      date: entry.date,
      timestamp: getTimestamp(entry.timestamp),
      type: 'Task'
    }))
  ]
    .sort((left, right) => right.timestamp - left.timestamp)
    .slice(0, 8);

  const entriesThisWeek = [...tracker.calories, ...tracker.expenses, ...tracker.tasks].filter(
    (entry) => {
      const entryDateKey = normalizeDateKey(entry.date);
      return entryDateKey && entryDateKey >= weekFloor;
    }
  ).length;

  const mealChartData = buildPieData(tracker.calories, 'meal', 'calories', mealOptions);
  const expenseChartData = buildPieData(tracker.expenses, 'category', 'amount', expenseOptions);

  const taskCompletion = tracker.tasks.length > 0 ? (completedTasks / tracker.tasks.length) * 100 : 0;
  const calorieProgress =
    settings.dailyCalorieGoal > 0 ? (todayCalories / settings.dailyCalorieGoal) * 100 : 0;
  const budgetProgress =
    settings.dailyExpenseLimit > 0 ? (todayExpenses / settings.dailyExpenseLimit) * 100 : 0;
  const calorieRemaining = Math.max(settings.dailyCalorieGoal - todayCalories, 0);
  const expenseRemaining = Math.max(settings.dailyExpenseLimit - todayExpenses, 0);
  const effectiveUsdaKey = settings.calorieApiKey.trim() || USDA_DEMO_KEY;

  let assistantNote = 'Start with one small check-in. A single meal, task, or expense keeps the day visible.';

  if (todayCalories > 0 || todayExpenses > 0 || tracker.tasks.length > 0) {
    assistantNote =
      'Your dashboard is live. Keep the streak moving by logging in real time instead of catching up later.';
  }

  if (todayExpenses > settings.dailyExpenseLimit) {
    assistantNote =
      'Spending is above your daily limit. Check the expense chart to see which category is pulling the budget upward.';
  } else if (todayCalories > settings.dailyCalorieGoal) {
    assistantNote =
      'Calories are above your daily goal. Use the meal chart to see where the biggest share of the day came from.';
  } else if (pendingTasks > 0 && completedTasks > 0) {
    assistantNote = 'You already have momentum. Knock out one more task and let the board end the day lighter.';
  } else if (tracker.tasks.length > 0 && completedTasks === tracker.tasks.length) {
    assistantNote = "The task list is clear. This is a good moment to add tomorrow's top priority while it is fresh.";
  }

  const sortedTasks = [...tracker.tasks].sort((left, right) => {
    if (left.completed !== right.completed) {
      return Number(left.completed) - Number(right.completed);
    }

    return getTimestamp(right.timestamp) - getTimestamp(left.timestamp);
  });

  function showNotice(section, tone, text) {
    setNotice({ section, tone, text });
  }

  function updateSettings(updates) {
    setTracker((current) => ({
      ...current,
      settings: {
        ...current.settings,
        ...updates
      }
    }));
  }

  async function fetchCalorieEstimate() {
    const foodQuery = calorieForm.food.trim();

    if (!foodQuery) {
      setCalorieLookupState({
        status: 'error',
        text: 'Type a food name first, then use the estimate button.'
      });
      return;
    }

    setCalorieLookupState({
      status: 'loading',
      text: 'Looking up a calorie estimate from USDA FoodData Central...'
    });

    try {
      const result = await lookupCaloriesFromUsda(foodQuery, effectiveUsdaKey);

      setCalorieForm((current) => ({
        ...current,
        calories: String(result.calories),
        calorieSource: `USDA estimate from ${result.description} (${result.dataType})`
      }));
      setCalorieLookupState({
        status: 'success',
        text: `${result.calories} kcal loaded from ${result.description}. You can edit the number before saving.`
      });
    } catch (error) {
      setCalorieLookupState({
        status: 'error',
        text:
          error instanceof Error
            ? error.message
            : 'The calorie lookup failed. You can still type the calories manually.'
      });
    }
  }

  function addCalorieEntry(event) {
    event.preventDefault();

    if (!calorieForm.food.trim() || !calorieForm.calories) {
      showNotice('calories', 'error', 'Add a food name and calories before saving.');
      return;
    }

    const entry = {
      id: createEntryId(),
      food: calorieForm.food.trim(),
      calories: Number(calorieForm.calories),
      meal: calorieForm.meal,
      calorieSource: calorieForm.calorieSource,
      date: todayKey,
      timestamp: Date.now()
    };

    setTracker((current) => ({
      ...current,
      calories: [entry, ...current.calories]
    }));
    setCalorieForm(defaultCalorieForm);
    setCalorieLookupState({ status: 'idle', text: '' });
    showNotice('calories', 'success', `${entry.food} added to your meal log.`);
  }

  function addExpenseEntry(event) {
    event.preventDefault();

    if (!expenseForm.description.trim() || !expenseForm.amount) {
      showNotice('expenses', 'error', 'Add a purchase name and amount before saving.');
      return;
    }

    const entry = {
      id: createEntryId(),
      description: expenseForm.description.trim(),
      amount: Number(expenseForm.amount),
      category: expenseForm.category,
      date: todayKey,
      timestamp: Date.now()
    };

    setTracker((current) => ({
      ...current,
      expenses: [entry, ...current.expenses]
    }));
    setExpenseForm(defaultExpenseForm);
    showNotice('expenses', 'success', `${entry.description} added to your spending log.`);
  }

  function addTaskEntry(event) {
    event.preventDefault();

    if (!taskForm.text.trim()) {
      showNotice('tasks', 'error', 'Add a task before saving it.');
      return;
    }

    const entry = {
      id: createEntryId(),
      text: taskForm.text.trim(),
      priority: taskForm.priority,
      completed: false,
      date: todayKey,
      timestamp: Date.now()
    };

    setTracker((current) => ({
      ...current,
      tasks: [entry, ...current.tasks]
    }));
    setTaskForm(defaultTaskForm);
    showNotice('tasks', 'success', 'Task added to your assistant board.');
  }

  function saveLimitSettings(event) {
    event.preventDefault();

    const nextCalorieGoal = Number(settingsForm.dailyCalorieGoal);
    const nextExpenseLimit = Number(settingsForm.dailyExpenseLimit);

    if (!Number.isFinite(nextCalorieGoal) || nextCalorieGoal <= 0) {
      showNotice('settings-limits', 'error', 'Set a daily calorie goal above 0.');
      return;
    }

    if (!Number.isFinite(nextExpenseLimit) || nextExpenseLimit <= 0) {
      showNotice('settings-limits', 'error', 'Set a daily expense limit above 0.');
      return;
    }

    updateSettings({
      dailyCalorieGoal: Math.round(nextCalorieGoal),
      dailyExpenseLimit: Number(nextExpenseLimit.toFixed(2))
    });
    showNotice('settings-limits', 'success', 'Daily calorie and expense limits updated.');
  }

  function saveApiSettings(event) {
    event.preventDefault();

    updateSettings({
      calorieApiKey: settingsForm.calorieApiKey.trim()
    });
    showNotice(
      'settings-api',
      'success',
      settingsForm.calorieApiKey.trim()
        ? 'USDA API key saved in your browser settings.'
        : 'Using the USDA demo key again. You can replace it anytime.'
    );
  }

  function toggleTask(taskId) {
    setTracker((current) => ({
      ...current,
      tasks: current.tasks.map((task) =>
        task.id === taskId
          ? {
              ...task,
              completed: !task.completed
            }
          : task
      )
    }));
  }

  function deleteCalorieEntry(entryId) {
    setTracker((current) => ({
      ...current,
      calories: current.calories.filter((entry) => entry.id !== entryId)
    }));
  }

  function deleteExpenseEntry(entryId) {
    setTracker((current) => ({
      ...current,
      expenses: current.expenses.filter((entry) => entry.id !== entryId)
    }));
  }

  function deleteTaskEntry(entryId) {
    setTracker((current) => ({
      ...current,
      tasks: current.tasks.filter((entry) => entry.id !== entryId)
    }));
  }

  return (
    <div className="page-shell">
      <main className="app-shell">
        <section className="hero">
          <div className="hero-copy-block">
            <p className="eyebrow">Personal tracker</p>
            <h1>Life HQ</h1>
            <p className="hero-copy">
              A single place to track meals, daily spending, and the tasks that keep your day moving.
            </p>
          </div>

          <div className="hero-aside">
            <div className="date-chip">
              <Calendar size={18} />
              <span>{formatHeaderDate()}</span>
            </div>
            <div className="hero-note">
              <p className="eyebrow">Today&apos;s assistant note</p>
              <h2>{assistantNote}</h2>
            </div>
          </div>
        </section>

        <nav className="tab-strip" aria-label="Sections">
          {tabs.map((tab) => {
            const Icon = tab.icon;

            return (
              <button
                key={tab.id}
                type="button"
                className={`tab-button ${activeTab === tab.id ? 'is-active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
              >
                <Icon size={18} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {activeTab === 'dashboard' && (
          <div className="section-stack">
            <section className="metrics-grid">
              <MetricTile
                icon={Apple}
                label="Calories today"
                value={todayCalories}
                detail={`Goal ${settings.dailyCalorieGoal} kcal`}
                accent="accent-coral"
              />
              <MetricTile
                icon={DollarSign}
                label="Spending today"
                value={currencyFormatter.format(todayExpenses)}
                detail={`Limit ${currencyFormatter.format(settings.dailyExpenseLimit)}`}
                accent="accent-teal"
              />
              <MetricTile
                icon={CheckCircle}
                label="Tasks done"
                value={`${completedTasks}/${tracker.tasks.length}`}
                detail={`${pendingTasks} still open`}
                accent="accent-gold"
              />
              <MetricTile
                icon={TrendingUp}
                label="Entries this week"
                value={entriesThisWeek}
                detail="Meals, expenses, and tasks"
                accent="accent-sky"
              />
            </section>

            <section className="two-column">
              <section className="panel">
                <div className="panel-heading">
                  <div>
                    <p className="eyebrow">Daily pulse</p>
                    <h2>Progress at a glance</h2>
                  </div>
                  <p className="panel-copy">
                    Keep your goals visible instead of guessing how the day is going.
                  </p>
                </div>

                <div className="progress-grid">
                  <ProgressRing
                    label="Nutrition"
                    detail={`${todayCalories} of ${settings.dailyCalorieGoal} kcal`}
                    value={calorieProgress}
                    color="#ff7a59"
                  />
                  <ProgressRing
                    label="Budget"
                    detail={`${currencyFormatter.format(todayExpenses)} of ${currencyFormatter.format(
                      settings.dailyExpenseLimit
                    )}`}
                    value={budgetProgress}
                    color="#2ec4b6"
                  />
                  <ProgressRing
                    label="Tasks"
                    detail={`${completedTasks} complete`}
                    value={taskCompletion}
                    color="#f4b942"
                  />
                </div>
              </section>

              <section className="panel assistant-panel">
                <div className="panel-heading">
                  <div>
                    <p className="eyebrow">Snapshot</p>
                    <h2>Your running totals</h2>
                  </div>
                  <p className="panel-copy">
                    A clearer picture of where the tracker stands overall.
                  </p>
                </div>

                <div className="summary-list">
                  <div className="summary-row">
                    <span>Total meal entries</span>
                    <strong>{tracker.calories.length}</strong>
                  </div>
                  <div className="summary-row">
                    <span>All-time calories</span>
                    <strong>{allTimeCalories} kcal</strong>
                  </div>
                  <div className="summary-row">
                    <span>Total expenses</span>
                    <strong>{tracker.expenses.length}</strong>
                  </div>
                  <div className="summary-row">
                    <span>All-time spending</span>
                    <strong>{currencyFormatter.format(allTimeSpending)}</strong>
                  </div>
                </div>

                <div className="insight-banner">
                  <strong>Focus for today</strong>
                  <p>
                    {pendingTasks > 0
                      ? `You have ${calorieRemaining} kcal and ${currencyFormatter.format(
                          expenseRemaining
                        )} left in today's limits. Finish one pending task while the day still feels movable.`
                      : "Your board is under control. Use the extra space to log tomorrow's top priority now."}
                  </p>
                </div>
              </section>
            </section>

            <section className="two-column charts-grid">
              <ChartPanel
                title="Meal balance"
                subtitle="Calories grouped by meal type."
                data={mealChartData}
                unit="calories"
              />
              <ChartPanel
                title="Spending split"
                subtitle="Where your money has gone so far."
                data={expenseChartData}
                unit="currency"
              />
            </section>

            <section className="panel">
              <div className="panel-heading">
                <div>
                  <p className="eyebrow">Timeline</p>
                  <h2>Recent activity</h2>
                </div>
                <p className="panel-copy">Your latest check-ins across food, money, and tasks.</p>
              </div>

              {recentActivity.length === 0 ? (
                <div className="empty-state">
                  <p>No activity yet. Add your first entry from one of the tabs above.</p>
                </div>
              ) : (
                <div className="activity-list">
                  {recentActivity.map((item) => (
                    <article className="activity-row" key={`${item.type}-${item.id}`}>
                      <div>
                        <p className="activity-type">{item.type}</p>
                        <h3>{item.title}</h3>
                        <p>{item.detail}</p>
                      </div>
                      <span>{formatDisplayDate(item.date)}</span>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {activeTab === 'calories' && (
          <div className="content-grid">
            <section className="panel">
              <div className="panel-heading">
                <div>
                  <p className="eyebrow">Meal log</p>
                  <h2>Add a nutrition entry</h2>
                </div>
                <p className="panel-copy">
                  Track what you ate and where the calories landed. Goal {settings.dailyCalorieGoal} kcal.
                </p>
              </div>

              <div className="limit-callout">
                <strong>{todayCalories} kcal logged today</strong>
                <p>{calorieRemaining} kcal remaining before you hit today's goal.</p>
              </div>

              <form className="entry-form" onSubmit={addCalorieEntry}>
                <label>
                  Food
                  <input
                    type="text"
                    placeholder="Chicken wrap"
                    value={calorieForm.food}
                    onChange={(event) => {
                      setCalorieForm((current) => ({
                        ...current,
                        food: event.target.value,
                        calorieSource: ''
                      }));
                      setCalorieLookupState({ status: 'idle', text: '' });
                    }}
                  />
                </label>

                <label>
                  Calories
                  <input
                    type="number"
                    min="0"
                    placeholder="540"
                    value={calorieForm.calories}
                    onChange={(event) =>
                      setCalorieForm((current) => ({ ...current, calories: event.target.value }))
                    }
                  />
                </label>

                <label>
                  Meal
                  <select
                    value={calorieForm.meal}
                    onChange={(event) =>
                      setCalorieForm((current) => ({ ...current, meal: event.target.value }))
                    }
                  >
                    {mealOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>

                {calorieLookupState.status !== 'idle' && (
                  <p className={`notice ${calorieLookupState.status === 'loading' ? 'info' : calorieLookupState.status}`}>
                    {calorieLookupState.text}
                  </p>
                )}

                {notice.section === 'calories' && (
                  <p className={`notice ${notice.tone}`}>{notice.text}</p>
                )}

                <div className="button-row">
                  <button
                    className="secondary-button"
                    type="button"
                    onClick={fetchCalorieEstimate}
                    disabled={calorieLookupState.status === 'loading'}
                  >
                    <Sparkles size={18} />
                    <span>
                      {calorieLookupState.status === 'loading'
                        ? 'Checking calories...'
                        : 'Estimate calories'}
                    </span>
                  </button>

                  <button className="submit-button" type="submit">
                    <PlusCircle size={18} />
                    <span>Add meal entry</span>
                  </button>
                </div>

                <p className="helper-copy">
                  The estimate uses USDA FoodData Central and fills the calories box for you. You can still change the number before saving.
                </p>
              </form>
            </section>

            <section className="panel">
              <div className="panel-heading">
                <div>
                  <p className="eyebrow">Recent meals</p>
                  <h2>{tracker.calories.length} saved entries</h2>
                </div>
                <p className="panel-copy">New meals appear instantly and stay saved in your browser.</p>
              </div>

              {tracker.calories.length === 0 ? (
                <div className="empty-state">
                  <p>No meals tracked yet. Add your first entry to wake this section up.</p>
                </div>
              ) : (
                <div className="entry-list">
                  {tracker.calories.map((entry) => (
                    <article className="entry-row" key={entry.id}>
                      <div>
                        <h3>{entry.food}</h3>
                        <p>
                          {entry.calories} kcal | {labelFromOptions(mealOptions, entry.meal)} |{' '}
                          {formatDisplayDate(entry.date)}
                        </p>
                        {entry.calorieSource && <p className="entry-tag">{entry.calorieSource}</p>}
                      </div>
                      <button
                        type="button"
                        className="icon-button"
                        onClick={() => deleteCalorieEntry(entry.id)}
                        aria-label={`Delete ${entry.food}`}
                      >
                        <Trash2 size={16} />
                      </button>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {activeTab === 'expenses' && (
          <div className="content-grid">
            <section className="panel">
              <div className="panel-heading">
                <div>
                  <p className="eyebrow">Money log</p>
                  <h2>Add an expense</h2>
                </div>
                <p className="panel-copy">
                  Track spending by category and watch the dashboard update. Limit {currencyFormatter.format(settings.dailyExpenseLimit)}.
                </p>
              </div>

              <div className="limit-callout limit-callout--teal">
                <strong>{currencyFormatter.format(todayExpenses)} spent today</strong>
                <p>{currencyFormatter.format(expenseRemaining)} left before you hit today's limit.</p>
              </div>

              <form className="entry-form" onSubmit={addExpenseEntry}>
                <label>
                  Description
                  <input
                    type="text"
                    placeholder="Groceries"
                    value={expenseForm.description}
                    onChange={(event) =>
                      setExpenseForm((current) => ({
                        ...current,
                        description: event.target.value
                      }))
                    }
                  />
                </label>

                <label>
                  Amount
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="42.50"
                    value={expenseForm.amount}
                    onChange={(event) =>
                      setExpenseForm((current) => ({ ...current, amount: event.target.value }))
                    }
                  />
                </label>

                <label>
                  Category
                  <select
                    value={expenseForm.category}
                    onChange={(event) =>
                      setExpenseForm((current) => ({ ...current, category: event.target.value }))
                    }
                  >
                    {expenseOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>

                {notice.section === 'expenses' && (
                  <p className={`notice ${notice.tone}`}>{notice.text}</p>
                )}

                <button className="submit-button" type="submit">
                  <PlusCircle size={18} />
                  <span>Add expense</span>
                </button>
              </form>
            </section>

            <section className="panel">
              <div className="panel-heading">
                <div>
                  <p className="eyebrow">Recent expenses</p>
                  <h2>{tracker.expenses.length} saved entries</h2>
                </div>
                <p className="panel-copy">Each purchase also updates the spending pie chart on the dashboard.</p>
              </div>

              {tracker.expenses.length === 0 ? (
                <div className="empty-state">
                  <p>No expenses tracked yet. Add your first purchase to start the breakdown.</p>
                </div>
              ) : (
                <div className="entry-list">
                  {tracker.expenses.map((entry) => (
                    <article className="entry-row" key={entry.id}>
                      <div>
                        <h3>{entry.description}</h3>
                        <p>
                          {currencyFormatter.format(Number(entry.amount || 0))} |{' '}
                          {labelFromOptions(expenseOptions, entry.category)} |{' '}
                          {formatDisplayDate(entry.date)}
                        </p>
                      </div>
                      <button
                        type="button"
                        className="icon-button"
                        onClick={() => deleteExpenseEntry(entry.id)}
                        aria-label={`Delete ${entry.description}`}
                      >
                        <Trash2 size={16} />
                      </button>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {activeTab === 'tasks' && (
          <div className="content-grid">
            <section className="panel">
              <div className="panel-heading">
                <div>
                  <p className="eyebrow">Assistant board</p>
                  <h2>Add a task</h2>
                </div>
                <p className="panel-copy">Capture next actions before they leave your head.</p>
              </div>

              <form className="entry-form" onSubmit={addTaskEntry}>
                <label>
                  Task
                  <input
                    type="text"
                    placeholder="Book dentist appointment"
                    value={taskForm.text}
                    onChange={(event) =>
                      setTaskForm((current) => ({ ...current, text: event.target.value }))
                    }
                  />
                </label>

                <label>
                  Priority
                  <select
                    value={taskForm.priority}
                    onChange={(event) =>
                      setTaskForm((current) => ({ ...current, priority: event.target.value }))
                    }
                  >
                    {priorityOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>

                {notice.section === 'tasks' && (
                  <p className={`notice ${notice.tone}`}>{notice.text}</p>
                )}

                <button className="submit-button" type="submit">
                  <PlusCircle size={18} />
                  <span>Add task</span>
                </button>
              </form>
            </section>

            <section className="panel">
              <div className="panel-heading">
                <div>
                  <p className="eyebrow">Task list</p>
                  <h2>{tracker.tasks.length} total tasks</h2>
                </div>
                <p className="panel-copy">Pending tasks stay at the top so your next action is always clear.</p>
              </div>

              {sortedTasks.length === 0 ? (
                <div className="empty-state">
                  <p>No tasks yet. Add one and your assistant board will start organizing it.</p>
                </div>
              ) : (
                <div className="entry-list">
                  {sortedTasks.map((entry) => (
                    <article
                      className={`entry-row task-row ${entry.completed ? 'task-row--done' : ''}`}
                      key={entry.id}
                    >
                      <button
                        type="button"
                        className={`task-toggle task-${entry.priority}`}
                        onClick={() => toggleTask(entry.id)}
                        aria-label={`Mark ${entry.text} as ${entry.completed ? 'open' : 'done'}`}
                      >
                        <CheckCircle size={18} />
                      </button>

                      <div className="task-copy">
                        <h3>{entry.text}</h3>
                        <p>
                          {labelFromOptions(priorityOptions, entry.priority)} | {entry.completed ? 'Done' : 'Open'} |{' '}
                          {formatDisplayDate(entry.date)}
                        </p>
                      </div>

                      <button
                        type="button"
                        className="icon-button"
                        onClick={() => deleteTaskEntry(entry.id)}
                        aria-label={`Delete ${entry.text}`}
                      >
                        <Trash2 size={16} />
                      </button>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {activeTab === 'settings' && (
          <div className="content-grid">
            <section className="panel">
              <div className="panel-heading">
                <div>
                  <p className="eyebrow">Daily limits</p>
                  <h2>Set your goals</h2>
                </div>
                <p className="panel-copy">
                  These limits drive the dashboard rings, remaining totals, and assistant notes.
                </p>
              </div>

              <form className="entry-form" onSubmit={saveLimitSettings}>
                <label>
                  Daily calorie goal
                  <input
                    type="number"
                    min="1"
                    placeholder="2000"
                    value={settingsForm.dailyCalorieGoal}
                    onChange={(event) =>
                      setSettingsForm((current) => ({
                        ...current,
                        dailyCalorieGoal: event.target.value
                      }))
                    }
                  />
                </label>

                <label>
                  Daily expense limit
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    placeholder="75"
                    value={settingsForm.dailyExpenseLimit}
                    onChange={(event) =>
                      setSettingsForm((current) => ({
                        ...current,
                        dailyExpenseLimit: event.target.value
                      }))
                    }
                  />
                </label>

                {notice.section === 'settings-limits' && (
                  <p className={`notice ${notice.tone}`}>{notice.text}</p>
                )}

                <button className="submit-button" type="submit">
                  <Settings2 size={18} />
                  <span>Save limits</span>
                </button>
              </form>
            </section>

            <section className="panel">
              <div className="panel-heading">
                <div>
                  <p className="eyebrow">Calorie API</p>
                  <h2>USDA auto-fill</h2>
                </div>
                <p className="panel-copy">
                  The meal form can fetch an estimate from USDA FoodData Central and still lets you edit the calories before saving.
                </p>
              </div>

              <form className="entry-form" onSubmit={saveApiSettings}>
                <label>
                  USDA API key
                  <input
                    type="text"
                    placeholder="Leave blank to use DEMO_KEY"
                    value={settingsForm.calorieApiKey}
                    onChange={(event) =>
                      setSettingsForm((current) => ({
                        ...current,
                        calorieApiKey: event.target.value
                      }))
                    }
                  />
                </label>

                <div className="limit-callout limit-callout--neutral">
                  <strong>{settingsForm.calorieApiKey.trim() ? 'Custom key ready' : 'Demo key active'}</strong>
                  <p>
                    {settingsForm.calorieApiKey.trim()
                      ? 'Your custom key will be used only in this browser.'
                      : 'Blank means the app uses USDA DEMO_KEY for light testing. For steady use, create your own free key.'}
                  </p>
                </div>

                {notice.section === 'settings-api' && (
                  <p className={`notice ${notice.tone}`}>{notice.text}</p>
                )}

                <div className="button-row">
                  <button className="secondary-button" type="button" onClick={() => {
                    setSettingsForm((current) => ({
                      ...current,
                      calorieApiKey: ''
                    }));
                  }}>
                    <span>Use demo key</span>
                  </button>

                  <button className="submit-button" type="submit">
                    <Sparkles size={18} />
                    <span>Save API settings</span>
                  </button>
                </div>

                <p className="helper-copy">
                  Do not place a real API key directly in code before publishing. This field stores it only in your browser, not in the repository.
                </p>
              </form>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
