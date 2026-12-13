// English dictionary. Structure: section.key — referenced as 'section.key'.
export const en = {
  app: {
    name: 'Nazwa Farm',
    tagline: 'Farm Accounting System',
    footer_tz: 'Asia/Dubai'
  },
  nav: {
    dashboard: 'Dashboard',
    customers: 'Customers',
    invoices: 'Sales & Invoices',
    payments: 'Customer Payments',
    dues: 'Customer Due',
    expenses: 'Expenses',
    employees: 'Employees',
    payroll: 'Payroll & Salary',
    cashbank: 'Cash & Bank',
    reports: 'Reports',
    settings: 'Settings',
    backup: 'Backup & Restore'
  },
  common: {
    save: 'Save',
    cancel: 'Cancel',
    confirm: 'Confirm',
    edit: 'Edit',
    delete: 'Delete',
    close: 'Close',
    search: 'Search',
    filter: 'Filter',
    add: 'Add',
    actions: 'Actions',
    status: 'Status',
    date: 'Date',
    amount: 'Amount',
    notes: 'Notes',
    yes: 'Yes',
    no: 'No',
    loading: 'Loading…',
    no_data: 'No data found',
    error_generic: 'Something went wrong. Please try again.',
    online: 'Online',
    offline: 'Offline',
    offline_banner: 'You are offline. Financial transactions are paused until reconnected.',
    print: 'Print',
    export_csv: 'Export CSV',
    export_pdf: 'PDF',
    back: 'Back',
    all: 'All',
    from: 'From',
    to: 'To',
    apply: 'Apply',
    refresh: 'Refresh',
    view: 'View',
    total: 'Total',
    customer: 'Customer',
    employee: 'Employee',
    month: 'Month',
    year: 'Year',
    category: 'Category',
    method: 'Method',
    reference: 'Reference',
    description: 'Description',
    required: 'This field is required',
    invalid_amount: 'Enter a valid amount',
    of: 'of',
    showing: 'Showing'
  },
  range: {
    today: 'Today',
    yesterday: 'Yesterday',
    thisWeek: 'This Week',
    thisMonth: 'This Month',
    lastMonth: 'Last Month',
    thisYear: 'This Year',
    custom: 'Custom Range'
  },
  login: {
    title: 'Sign in to Nazwa Farm',
    subtitle: 'Business accounting & management system',
    email: 'Email',
    password: 'Password',
    sign_in: 'Sign In',
    signing_in: 'Signing in…',
    sign_up: 'Create Account',
    signing_up: 'Creating account…',
    no_account: "Don't have an account?",
    have_account: 'Already have an account?',
    forgot: 'Forgot password?',
    reset_sent: 'Password reset email sent. Check your inbox.',
    invalid_creds: 'Invalid email or password.',
    need_config: 'Setup required: add your Supabase Project URL and anon key to js/config.js, then reload.',
    first_user_note: 'The first registered account becomes the admin. Later accounts register as staff and need admin activation.',
    signup_ok: 'Account created.',
    signup_pending: 'Account created. It can sign in once an admin activates it.',
    name: 'Full name'
  },
  dash: {
    subtitle_range: 'for {range}',
    cards: {
      sales: 'Total Sales',
      payments_received: 'Payments Received',
      expenses: 'Total Expenses',
      net_profit: 'Net Profit',
      customer_due: 'Outstanding Customer Due',
      active_customers: 'Active Customers',
      employees: 'Total Employees',
      salary_expense: 'Monthly Salary Expense',
      salary_paid: 'Salary Paid',
      salary_outstanding: 'Salary Outstanding',
      cash_balance: 'Cash Balance',
      bank_balance: 'Bank Balance'
    },
    charts: {
      rev_vs_exp: 'Revenue vs Expenses',
      profit_trend: 'Monthly Profit Trend',
      customer_sales: 'Customer Sales Overview',
      expense_breakdown: 'Expense Category Breakdown',
      collection_trend: 'Payment Collection Trend',
      salary_overview: 'Employee Salary Overview'
    },
    sections: {
      recent_sales: 'Recent Sales',
      recent_payments: 'Recent Payments',
      recent_expenses: 'Recent Expenses',
      due_customers: 'Customers With Outstanding Due',
      salary_due_employees: 'Employees With Salary Due',
      monthly_summary: 'Monthly Financial Summary',
      view_all: 'View all'
    },
    cols: {
      month: 'Month',
      sales: 'Sales',
      expenses: 'Expenses',
      profit: 'Profit',
      due: 'Due',
      last_purchase: 'Last Purchase',
      last_payment: 'Last Payment'
    }
  },
  roles: {
    admin: 'Admin',
    staff: 'Staff'
  },
  exp: {
    seeds: 'Seeds', fertilizers: 'Fertilizers', pesticides: 'Pesticides',
    water_irrigation: 'Water / Irrigation', electricity: 'Electricity', farm_labour: 'Farm Labour',
    staff_salary: 'Staff Salary', vehicle_fuel: 'Vehicle Fuel', vehicle_maintenance: 'Vehicle Maintenance',
    transportation: 'Transportation', packaging: 'Packaging', equipment: 'Equipment',
    land_rent: 'Land Rent', warehouse: 'Warehouse', marketing: 'Marketing', other: 'Other'
  },
  pay: {
    cash: 'Cash', bank: 'Bank Transfer', card: 'Card', other: 'Other'
  },
  cust_cat: {
    grocery: 'Grocery Shop', restaurant: 'Restaurant', supermarket: 'Supermarket',
    wholesale: 'Wholesale Buyer', individual: 'Individual Customer', other: 'Other'
  },
  pos: {
    farm_worker: 'Farm Worker', driver: 'Driver', supervisor: 'Supervisor',
    accountant: 'Accountant', packing_worker: 'Packing Worker', sales_staff: 'Sales Staff', other: 'Other'
  },
  unit: {
    kg: 'KG', gram: 'Gram', bundle: 'Bundle', piece: 'Piece',
    box: 'Box', crate: 'Crate', bag: 'Bag', other: 'Other'
  },
  status: {
    paid: 'Paid',
    partial: 'Partial',
    unpaid: 'Unpaid',
    posted: 'Posted',
    reversed: 'Reversed',
    void: 'Void',
    draft: 'Draft',
    approved: 'Approved',
    open: 'Open',
    deducted: 'Deducted',
    active: 'Active',
    archived: 'Archived',
    debit: 'Debit',
    credit: 'Credit'
  },
  table: {
    empty: 'No records found'
  }
};
