const { formatDate, formatMonth, formatMoney } = require('./util');

const STORAGE_KEY = 'ACCOUNT_RECORDS';

const ICON_MAP = {
  'icon-food': '🍚',
  'icon-transport': '🚌',
  'icon-shopping': '🛍️',
  'icon-study': '📚',
  'icon-house': '🏠',
  'icon-entertainment': '🎮',
  'icon-medical': '💊',
  'icon-salary': '💼',
  'icon-bonus': '🎁',
  'icon-finance': '📈',
  'icon-part-time': '🧑‍💻'
};

const normalizeRecordIcon = (record) => {
  const icon = record && record.categoryIcon;
  if (!icon) {
    return { ...record, categoryIcon: '📦' };
  }

  if (ICON_MAP[icon]) {
    return { ...record, categoryIcon: ICON_MAP[icon] };
  }

  return record;
};

const normalizeRecords = (records) => {
  let changed = false;
  const nextRecords = records.map((item) => {
    const nextItem = normalizeRecordIcon(item);
    if (nextItem.categoryIcon !== item.categoryIcon) {
      changed = true;
    }
    return nextItem;
  });

  return {
    records: nextRecords,
    changed
  };
};

const createMockRecords = () => {
  const now = new Date();
  const today = formatDate(now);

  const yesterdayDate = new Date(now);
  yesterdayDate.setDate(now.getDate() - 1);
  const yesterday = formatDate(yesterdayDate);

  const monthStartDate = new Date(now);
  monthStartDate.setDate(1);
  const monthStart = formatDate(monthStartDate);

  const nowTs = Date.now();

  return [
    {
      id: nowTs,
      type: 'expense',
      categoryId: 'c_food',
      categoryName: '餐饮',
      categoryIcon: 'icon-food',
      amount: Number(formatMoney(32)),
      date: today,
      remark: '午餐',
      createTime: nowTs
    },
    {
      id: nowTs - 1,
      type: 'income',
      categoryId: 'c_salary',
      categoryName: '工资',
      categoryIcon: 'icon-salary',
      amount: Number(formatMoney(5000)),
      date: today,
      remark: '本月工资',
      createTime: nowTs - 1
    },
    {
      id: nowTs - 2,
      type: 'expense',
      categoryId: 'c_transport',
      categoryName: '交通',
      categoryIcon: 'icon-transport',
      amount: Number(formatMoney(18.5)),
      date: yesterday,
      remark: '地铁',
      createTime: nowTs - 2
    },
    {
      id: nowTs - 3,
      type: 'income',
      categoryId: 'c_bonus',
      categoryName: '奖金',
      categoryIcon: 'icon-bonus',
      amount: Number(formatMoney(888)),
      date: monthStart,
      remark: '项目奖励',
      createTime: nowTs - 3
    }
  ];
};

const getRecords = () => {
  try {
    const records = wx.getStorageSync(STORAGE_KEY);
    if (Array.isArray(records) && records.length > 0) {
      const normalized = normalizeRecords(records);
      if (normalized.changed) {
        wx.setStorageSync(STORAGE_KEY, normalized.records);
      }
      return normalized.records;
    }

    const mockRecords = createMockRecords();
    wx.setStorageSync(STORAGE_KEY, mockRecords);
    return mockRecords;
  } catch (error) {
    const mockRecords = createMockRecords();
    try {
      wx.setStorageSync(STORAGE_KEY, mockRecords);
    } catch (e) {
      // ignore storage write error
    }
    return mockRecords;
  }
};

const saveRecord = (record) => {
  const currentRecords = getRecords();
  const timestamp = Date.now();

  const newRecord = {
    ...record,
    id: timestamp,
    createTime: timestamp,
    amount: Number(formatMoney((record && record.amount) || 0)),
    date: (record && record.date) || formatDate(new Date())
  };

  const nextRecords = [newRecord, ...currentRecords];

  try {
    wx.setStorageSync(STORAGE_KEY, nextRecords);
  } catch (error) {
    return currentRecords;
  }

  return nextRecords;
};

const deleteRecord = (id) => {
  const currentRecords = getRecords();
  const targetId = Number(id);
  const nextRecords = currentRecords.filter((item) => Number(item.id) !== targetId);

  try {
    wx.setStorageSync(STORAGE_KEY, nextRecords);
  } catch (error) {
    return currentRecords;
  }

  return nextRecords;
};

const getMonthRecords = (year, month) => {
  const currentRecords = getRecords();
  const monthText = `${year}-${`${month}`.padStart(2, '0')}`;

  return currentRecords.filter((record) => {
    const recordMonth = record && record.date ? record.date.slice(0, 7) : '';
    return recordMonth === monthText;
  });
};

const getStatistics = (year, month) => {
  const monthRecords = getMonthRecords(year, month);

  const stats = monthRecords.reduce(
    (acc, item) => {
      const amount = Number(formatMoney((item && item.amount) || 0));

      if (item.type === 'income') {
        acc.totalIncome += amount;
      } else if (item.type === 'expense') {
        acc.totalExpense += amount;
      }

      return acc;
    },
    {
      totalIncome: 0,
      totalExpense: 0,
      balance: 0
    }
  );

  const totalIncome = Number(formatMoney(stats.totalIncome));
  const totalExpense = Number(formatMoney(stats.totalExpense));
  const balance = Number(formatMoney(totalIncome - totalExpense));

  return {
    month: formatMonth(new Date(`${year}-${`${month}`.padStart(2, '0')}-01`)),
    totalIncome,
    totalExpense,
    balance
  };
};

module.exports = {
  STORAGE_KEY,
  getRecords,
  saveRecord,
  deleteRecord,
  getMonthRecords,
  getStatistics
};
