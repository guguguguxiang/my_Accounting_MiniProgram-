const storage = require('../../utils/storage');
const { formatDate, formatMoney } = require('../../utils/util');

const getTimeText = (recordDate) => {
  const today = formatDate(new Date());
  if (recordDate === today) {
    return '今天';
  }

  const record = new Date(recordDate);
  if (Number.isNaN(record.getTime())) {
    return '';
  }

  const month = `${record.getMonth() + 1}`.padStart(2, '0');
  const day = `${record.getDate()}`.padStart(2, '0');
  return `${month}-${day}`;
};

Page({
  data: {
    monthSummary: {
      totalIncome: '0.00',
      totalExpense: '0.00',
      balance: '0.00'
    },
    groupedRecords: []
  },

  onShow() {
    this.loadData();
  },

  onPullDownRefresh() {
    this.loadData();
    wx.stopPullDownRefresh();
  },

  loadData() {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;

    const stats = storage.getStatistics(year, month);
    const records = storage.getRecords();

    const monthSummary = {
      totalIncome: formatMoney(stats.totalIncome || 0),
      totalExpense: formatMoney(stats.totalExpense || 0),
      balance: formatMoney(stats.balance || 0)
    };

    const groups = [];
    const dateMap = {};

    records.forEach((record) => {
      const dateKey = record.date || '';

      if (!dateMap[dateKey]) {
        dateMap[dateKey] = {
          dateStr: dateKey,
          dateTitle: dateKey,
          dayExpense: 0,
          dayExpenseText: '0.00',
          list: []
        };
        groups.push(dateMap[dateKey]);
      }

      const amount = Number(record.amount || 0);
      if (record.type === 'expense') {
        dateMap[dateKey].dayExpense += amount;
      }

      const amountPrefix = record.type === 'income' ? '+' : '-';
      const amountText = `${amountPrefix}${formatMoney(amount)}`;

      dateMap[dateKey].list.push({
        ...record,
        timeText: getTimeText(record.date),
        amountText
      });

      dateMap[dateKey].dayExpenseText = formatMoney(dateMap[dateKey].dayExpense);
    });

    const today = formatDate(new Date());
    groups.forEach((group) => {
      if (group.dateStr === today) {
        group.dateTitle = '今天';
      }
    });

    this.setData({
      monthSummary,
      groupedRecords: groups
    });
  },

  deleteItem(e) {
    const { id } = e.currentTarget.dataset;
    if (!id) {
      return;
    }

    wx.showModal({
      title: '删除记录',
      content: '确认删除这条记录吗？',
      success: (res) => {
        if (!res.confirm) {
          return;
        }

        storage.deleteRecord(id);
        this.loadData();
      }
    });
  }
});
