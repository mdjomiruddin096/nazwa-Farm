// বাংলা অভিধান।
export const bn = {
  app: {
    name: 'নাজওয়া ফার্ম',
    tagline: 'ফার্ম হিসাব ব্যবস্থা',
    footer_tz: 'এশিয়া/দুবাই'
  },
  nav: {
    dashboard: 'ড্যাশবোর্ড',
    customers: 'গ্রাহক',
    invoices: 'বিক্রয় ও ইনভয়েস',
    payments: 'গ্রাহক পেমেন্ট',
    dues: 'গ্রাহক বকেয়া',
    expenses: 'ব্যয়',
    employees: 'কর্মচারী',
    payroll: 'পেরোল ও বেতন',
    cashbank: 'নগদ ও ব্যাংক',
    reports: 'রিপোর্ট',
    settings: 'সেটিংস',
    backup: 'ব্যাকআপ ও পুনরুদ্ধার'
  },
  common: {
    save: 'সংরক্ষণ',
    cancel: 'বাতিল',
    confirm: 'নিশ্চিত করুন',
    edit: 'সম্পাদনা',
    delete: 'মুছে ফেলুন',
    close: 'বন্ধ করুন',
    search: 'খুঁজুন',
    filter: 'ফিল্টার',
    add: 'যোগ করুন',
    actions: 'কার্যক্রম',
    status: 'অবস্থা',
    date: 'তারিখ',
    amount: 'পরিমাণ',
    notes: 'মন্তব্য',
    yes: 'হ্যাঁ',
    no: 'না',
    loading: 'লোড হচ্ছে…',
    no_data: 'কোনো তথ্য পাওয়া যায়নি',
    error_generic: 'কিছু একটি সমস্যা হয়েছে। আবার চেষ্টা করুন।',
    online: 'অনলাইন',
    offline: 'অফলাইন',
    offline_banner: 'আপনি অফলাইনে আছেন। সংযোগ ফিরলে আর্থিক লেনদেন চালু হবে।',
    print: 'প্রিন্ট',
    export_csv: 'CSV এক্সপোর্ট',
    export_pdf: 'পিডিএফ',
    back: 'ফিরে যান',
    all: 'সব',
    from: 'থেকে',
    to: 'পর্যন্ত',
    apply: 'প্রয়োগ করুন',
    refresh: 'রিফ্রেশ',
    view: 'দেখুন',
    total: 'মোট',
    customer: 'গ্রাহক',
    employee: 'কর্মচারী',
    month: 'মাস',
    year: 'বছর',
    category: 'বিভাগ',
    method: 'পদ্ধতি',
    reference: 'রেফারেন্স',
    description: 'বিবরণ',
    required: 'এই ঘরটি পূরণ করুন',
    invalid_amount: 'সঠিক পরিমাণ লিখুন',
    of: '/',
    showing: 'দেখানো হচ্ছে'
  },
  range: {
    today: 'আজ',
    yesterday: 'গতকাল',
    thisWeek: 'এই সপ্তাহ',
    thisMonth: 'এই মাস',
    lastMonth: 'গত মাস',
    thisYear: 'এই বছর',
    custom: 'নির্দিষ্ট সময়'
  },
  login: {
    title: 'নাজওয়া ফার্মে প্রবেশ',
    subtitle: 'ব্যবসার হিসাব ও ব্যবস্থাপনা ব্যবস্থা',
    email: 'ইমেইল',
    password: 'পাসওয়ার্ড',
    sign_in: 'প্রবেশ করুন',
    signing_in: 'প্রবেশ হচ্ছে…',
    sign_up: 'অ্যাকাউন্ট খুলুন',
    signing_up: 'অ্যাকাউন্ট খোলা হচ্ছে…',
    no_account: 'অ্যাকাউন্ট নেই?',
    have_account: 'অ্যাকাউন্ট আছে?',
    forgot: 'পাসওয়ার্ড ভুলে গেছেন?',
    reset_sent: 'পাসওয়ার্ড রিসেট ইমেইল পাঠানো হয়েছে। ইনবক্স দেখুন।',
    invalid_creds: 'ইমেইল বা পাসওয়ার্ড সঠিক নয়।',
    need_config: 'সেটআপ প্রয়োজন: js/config.js ফাইলে Supabase URL ও anon key বসিয়ে পুনরায় লোড করুন।',
    first_user_note: 'প্রথম নিবন্ধিত অ্যাকাউন্টটি অ্যাডমিন হবে। পরের নিবন্ধনগুলো স্টাফ হিসেবে যুক্ত হবে এবং অ্যাডমিনের অনুমোদন লাগবে।',
    signup_ok: 'অ্যাকাউন্ট তৈরি হয়েছে।',
    signup_pending: 'অ্যাকাউন্ট তৈরি হয়েছে। অ্যাডমিন সক্রিয় করলে প্রবেশ করতে পারবেন।',
    name: 'পূর্ণ নাম'
  },
  dash: {
    subtitle_range: '— {range}',
    cards: {
      sales: 'মোট বিক্রয়',
      payments_received: 'প্রাপ্ত পেমেন্ট',
      expenses: 'মোট ব্যয়',
      net_profit: 'নিট লাভ',
      customer_due: 'মোট গ্রাহক বকেয়া',
      active_customers: 'সক্রিয় গ্রাহক',
      employees: 'মোট কর্মচারী',
      salary_expense: 'মাসিক বেতন ব্যয়',
      salary_paid: 'পরিশোধিত বেতন',
      salary_outstanding: 'বকেয়া বেতন',
      cash_balance: 'নগদ ব্যালেন্স',
      bank_balance: 'ব্যাংক ব্যালেন্স'
    },
    charts: {
      rev_vs_exp: 'আয় বনাম ব্যয়',
      profit_trend: 'মাসিক লাভের ধারা',
      customer_sales: 'গ্রাহক অনুযায়ী বিক্রয়',
      expense_breakdown: 'ব্যয়ের বিভাগ',
      collection_trend: 'পেমেন্ট আদায়ের ধারা',
      salary_overview: 'কর্মচারী বেতন'
    },
    sections: {
      recent_sales: 'সাম্প্রতিক বিক্রয়',
      recent_payments: 'সাম্প্রতিক পেমেন্ট',
      recent_expenses: 'সাম্প্রতিক ব্যয়',
      due_customers: 'বকেয়াসহ গ্রাহক',
      salary_due_employees: 'বেতন বকেয়াসহ কর্মচারী',
      monthly_summary: 'মাসিক আর্থিক সারসংক্ষেপ',
      view_all: 'সব দেখুন'
    },
    cols: {
      month: 'মাস',
      sales: 'বিক্রয়',
      expenses: 'ব্যয়',
      profit: 'লাভ',
      due: 'বকেয়া',
      last_purchase: 'শেষ কেনা',
      last_payment: 'শেষ পেমেন্ট'
    }
  },
  roles: {
    admin: 'অ্যাডমিন',
    staff: 'স্টাফ'
  },
  exp: {
    seeds: 'বীজ', fertilizers: 'সার', pesticides: 'কীটনাশক',
    water_irrigation: 'পানি / সেচ', electricity: 'বিদ্যুৎ', farm_labour: 'খামার শ্রম',
    staff_salary: 'কর্মচারী বেতন', vehicle_fuel: 'গাড়ির জ্বালানি', vehicle_maintenance: 'গাড়ি রক্ষণাবেক্ষণ',
    transportation: 'পরিবহন', packaging: 'প্যাকেজিং', equipment: 'সরঞ্জাম',
    land_rent: 'জমির ভাড়া', warehouse: 'গুদাম', marketing: 'বিপণন', other: 'অন্যান্য'
  },
  pay: {
    cash: 'নগদ', bank: 'ব্যাংক ট্রান্সফার', card: 'কার্ড', other: 'অন্যান্য'
  },
  cust_cat: {
    grocery: 'গ্রোসারি দোকান', restaurant: 'রেস্টুরেন্ট', supermarket: 'সুপারমার্কেট',
    wholesale: 'পাইকারি ক্রেতা', individual: 'ব্যক্তিগত গ্রাহক', other: 'অন্যান্য'
  },
  pos: {
    farm_worker: 'খামার শ্রমিক', driver: 'ড্রাইভার', supervisor: 'সুপারভাইজার',
    accountant: 'হিসাবরক্ষক', packing_worker: 'প্যাকিং শ্রমিক', sales_staff: 'বিক্রয় কর্মী', other: 'অন্যান্য'
  },
  unit: {
    kg: 'কেজি', gram: 'গ্রাম', bundle: 'বান্ডিল', piece: 'পিস',
    box: 'বক্স', crate: 'ক্রেট', bag: 'ব্যাগ', other: 'অন্যান্য'
  },
  status: {
    paid: 'পরিশোধিত',
    partial: 'আংশিক',
    unpaid: 'অপরিশোধিত',
    posted: 'হিসাবভুক্ত',
    reversed: 'বাতিলপ্রাপ্ত',
    void: 'বাতিল',
    draft: 'খসড়া',
    approved: 'অনুমোদিত',
    open: 'উন্মুক্ত',
    deducted: 'কাটা হয়েছে',
    active: 'সক্রিয়',
    archived: 'সংরক্ষিত',
    debit: 'ডেবিট',
    credit: 'ক্রেডিট'
  },
  table: {
    empty: 'কোনো রেকর্ড পাওয়া যায়নি'
  }
};
