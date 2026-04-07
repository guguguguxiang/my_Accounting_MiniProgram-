const { formatDate } = require('../../utils/util');
const { saveRecord } = require('../../utils/storage');

const expenseCategories = [
  { id: 'c_food', name: '餐饮', icon: '🍚' },
  { id: 'c_transport', name: '交通', icon: '🚌' },
  { id: 'c_shopping', name: '购物', icon: '🛍️' },
  { id: 'c_study', name: '学习', icon: '📚' },
  { id: 'c_house', name: '住房', icon: '🏠' },
  { id: 'c_entertainment', name: '娱乐', icon: '🎮' },
  { id: 'c_medical', name: '医疗', icon: '💊' },
  { id: 'c_other_expense', name: '设置', icon: '➕' }
];

const incomeCategories = [
  { id: 'c_salary', name: '工资', icon: '💼' },
  { id: 'c_bonus', name: '奖金', icon: '🎁' },
  { id: 'c_finance', name: '理财', icon: '📈' },
  { id: 'c_part_time', name: '兼职', icon: '🧑‍💻' }
];

Page({
  data: {
    type: 'expense',
    amountStr: '0',
    selectedCategory: expenseCategories[0],
    date: formatDate(new Date()),
    remark: '',
    isSaving: false,
    expenseCategories,
    incomeCategories,
    currentCategories: expenseCategories,
    keyboardKeys: ['7', '8', '9', '4', '5', '6', '1', '2', '3', '.', '0', 'del']
  },

  handleTypeChange(e) {
    const { type } = e.currentTarget.dataset;
    if (!type || type === this.data.type) {
      return;
    }

    const currentCategories = type === 'expense' ? this.data.expenseCategories : this.data.incomeCategories;
    const selectedCategory = currentCategories.length > 0 ? currentCategories[0] : null;

    this.setData({
      type,
      currentCategories,
      selectedCategory
    });
  },

  handleCategorySelect(e) {
    const { index } = e.currentTarget.dataset;
    const category = this.data.currentCategories[index];
    if (!category) {
      return;
    }

    this.setData({
      selectedCategory: category
    });
  },

  handleDateChange(e) {
    const date = e.detail.value;
    this.setData({ date });
  },

  handleKeyTap(e) {
    const { key } = e.currentTarget.dataset;

    if (key === 'del') {
      this.handleDelete();
      return;
    }

    if (key === '.') {
      this.handleDot();
      return;
    }

    this.handleNumber(key);
  },

  handleNumber(numberText) {
    const { amountStr } = this.data;

    if (amountStr.includes('.')) {
      const decimalPart = amountStr.split('.')[1] || '';
      if (decimalPart.length >= 2) {
        return;
      }
    }

    const pureDigits = amountStr.replace('.', '');
    if (pureDigits.length >= 9) {
      return;
    }

    if (amountStr === '0') {
      if (numberText === '0') {
        return;
      }
      this.setData({ amountStr: numberText });
      return;
    }

    this.setData({
      amountStr: `${amountStr}${numberText}`
    });
  },

  handleDot() {
    const { amountStr } = this.data;
    if (amountStr.includes('.')) {
      return;
    }

    this.setData({
      amountStr: `${amountStr}.`
    });
  },

  handleDelete() {
    const { amountStr } = this.data;
    if (amountStr.length <= 1) {
      this.setData({ amountStr: '0' });
      return;
    }

    const nextAmount = amountStr.slice(0, -1);
    this.setData({ amountStr: nextAmount || '0' });
  },

  handleSubmit() {
    const { amountStr, selectedCategory, type, date, remark, isSaving } = this.data;

    if (isSaving) {
      return;
    }

    const amount = parseFloat(amountStr);
    if (!amount || amount === 0) {
      wx.showToast({
        title: '请输入金额',
        icon: 'none'
      });
      return;
    }

    if (!selectedCategory || !selectedCategory.id) {
      wx.showToast({
        title: '请选择分类',
        icon: 'none'
      });
      return;
    }

    this.setData({ isSaving: true });

    const record = {
      type,
      categoryId: selectedCategory.id,
      categoryName: selectedCategory.name,
      categoryIcon: selectedCategory.icon,
      amount: Number(amount.toFixed(2)),
      date,
      remark: remark || ''
    };

    try {
      saveRecord(record);

      this.setData({
        amountStr: '0'
      });

      wx.showToast({
        title: '记账成功',
        icon: 'success',
        duration: 1500
      });

      setTimeout(() => {
        this.setData({ isSaving: false });
        wx.navigateBack();
      }, 800);
    } catch (error) {
      this.setData({ isSaving: false });
      wx.showToast({
        title: '保存失败',
        icon: 'none'
      });
    }
  }
});
