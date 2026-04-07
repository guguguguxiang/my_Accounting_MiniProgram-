const storage = require('../../utils/storage');
const util = require('../../utils/util');

const COLOR_POOL = {
  餐饮: '#FF8A00',
  学习: '#FFC700',
  住房: '#41C95D',
  购物: '#2D8CFF',
  交通: '#7A8CFF',
  娱乐: '#A855F7',
  医疗: '#F35A5A',
  设置: '#9AA0A6',
  工资: '#00B578',
  奖金: '#19BE6B',
  理财: '#00A6A6',
  兼职: '#36CFC9',
  其他: '#A0AEC0'
};

const getMonthLabel = (monthStr) => {
  const month = Number((monthStr || '').slice(5, 7));
  return `${month || 1}月`;
};

Page({
  data: {
    currentMonth: '',
    monthLabel: '',
    statType: 'expense',
    totalIncome: 0,
    totalExpense: 0,
    netAmount: 0,
    totalIncomeText: '0.00',
    totalExpenseText: '0.00',
    netAmountText: '0.00',
    rankList: [],
    activeSlice: null,
    rankTitleText: '支出排行榜',
    emptyRankText: '本月暂无支出数据'
  },

  onShow() {
    if (!this.data.currentMonth) {
      const currentMonth = util.formatMonth(new Date());
      this.setData(
        {
          currentMonth,
          monthLabel: getMonthLabel(currentMonth)
        },
        () => {
          this.loadData();
        }
      );
      return;
    }

    this.loadData();
  },

  onReady() {
    this.initCanvas();
  },

  onHide() {
    this.clearCanvasTimers();
  },

  onUnload() {
    this.clearCanvasTimers();
  },

  clearCanvasTimers() {
    if (this.canvasRetryTimer) {
      clearTimeout(this.canvasRetryTimer);
      this.canvasRetryTimer = null;
    }
  },

  initCanvas(retryCount = 0) {
    wx.createSelectorQuery()
      .in(this)
      .select('#donutCanvas')
      .fields({ node: true, size: true })
      .exec((res) => {
        if (!res || !res[0] || !res[0].node || !res[0].width || !res[0].height) {
          if (retryCount < 6) {
            this.canvasRetryTimer = setTimeout(() => {
              this.initCanvas(retryCount + 1);
            }, 80);
          }
          return;
        }

        this.canvasNode = res[0].node;
        this.canvasCtx = this.canvasNode.getContext('2d');
        this.canvasLogicalWidth = res[0].width;
        this.canvasLogicalHeight = res[0].height;
        this.canvasDpr = wx.getSystemInfoSync().pixelRatio || 1;
        this.canvasReady = true;

        if (this.pendingChartData) {
          const { totalAmount, rankList } = this.pendingChartData;
          this.pendingChartData = null;
          this.drawDonutChart(totalAmount, rankList);
        }
      });
  },

  handleMonthChange(e) {
    const monthValue = e.detail.value.slice(0, 7);

    this.setData(
      {
        currentMonth: monthValue,
        monthLabel: getMonthLabel(monthValue),
        activeSlice: null
      },
      () => {
        this.loadData();
      }
    );
  },

  handleTypeSwitch(e) {
    const { type } = e.currentTarget.dataset;
    if (!type || type === this.data.statType) {
      return;
    }

    this.setData(
      {
        statType: type,
        activeSlice: null
      },
      () => {
        this.loadData();
      }
    );
  },

  loadData() {
    const [yearText, monthText] = (this.data.currentMonth || '').split('-');
    const year = Number(yearText);
    const month = Number(monthText);

    if (!year || !month) {
      this.updateEmptyState();
      return;
    }

    const monthRecords = storage.getMonthRecords(year, month) || [];

    const totalIncome = monthRecords
      .filter((item) => item && item.type === 'income')
      .reduce((sum, item) => sum + Number(item.amount || 0), 0);

    const totalExpense = monthRecords
      .filter((item) => item && item.type === 'expense')
      .reduce((sum, item) => sum + Number(item.amount || 0), 0);

    const netAmount = totalIncome - totalExpense;

    const targetRecords = monthRecords.filter((item) => item && item.type === this.data.statType);
    const totalAmount = targetRecords.reduce((sum, item) => sum + Number(item.amount || 0), 0);

    const rankTitleText = this.data.statType === 'expense' ? '支出排行榜' : '收入排行榜';
    const emptyRankText = this.data.statType === 'expense' ? '本月暂无支出数据' : '本月暂无收入数据';

    if (targetRecords.length === 0) {
      this.setData({
        totalIncome,
        totalExpense,
        netAmount,
        totalIncomeText: util.formatMoney(totalIncome),
        totalExpenseText: util.formatMoney(totalExpense),
        netAmountText: util.formatMoney(netAmount),
        rankList: [],
        activeSlice: null,
        rankTitleText,
        emptyRankText
      });
      this.requestChartDraw(0, []);
      return;
    }

    const categoryMap = {};
    targetRecords.forEach((item) => {
      const categoryName = item.categoryName || '其他';
      if (!categoryMap[categoryName]) {
        categoryMap[categoryName] = {
          categoryName,
          icon: item.categoryIcon || '📦',
          amount: 0
        };
      }
      categoryMap[categoryName].amount += Number(item.amount || 0);
    });

    const rankList = Object.keys(categoryMap)
      .map((key) => {
        const item = categoryMap[key];
        const percent = totalAmount > 0 ? Math.round((item.amount / totalAmount) * 100) : 0;

        return {
          categoryName: item.categoryName,
          icon: item.icon,
          amount: Number(util.formatMoney(item.amount)),
          amountText: util.formatMoney(item.amount),
          percent,
          color: COLOR_POOL[item.categoryName] || COLOR_POOL.其他
        };
      })
      .sort((a, b) => b.amount - a.amount);

    this.setData({
      totalIncome,
      totalExpense,
      netAmount,
      totalIncomeText: util.formatMoney(totalIncome),
      totalExpenseText: util.formatMoney(totalExpense),
      netAmountText: util.formatMoney(netAmount),
      rankList,
      activeSlice: rankList[0] || null,
      rankTitleText,
      emptyRankText
    });

    this.requestChartDraw(totalAmount, rankList);
  },

  updateEmptyState() {
    const rankTitleText = this.data.statType === 'expense' ? '支出排行榜' : '收入排行榜';
    const emptyRankText = this.data.statType === 'expense' ? '本月暂无支出数据' : '本月暂无收入数据';

    this.setData({
      totalIncome: 0,
      totalExpense: 0,
      netAmount: 0,
      totalIncomeText: '0.00',
      totalExpenseText: '0.00',
      netAmountText: '0.00',
      rankList: [],
      activeSlice: null,
      rankTitleText,
      emptyRankText
    });
    this.requestChartDraw(0, []);
  },

  requestChartDraw(totalAmount, rankList) {
    if (!this.canvasReady || !this.canvasNode || !this.canvasCtx) {
      this.pendingChartData = { totalAmount, rankList };
      return;
    }

    this.drawDonutChart(totalAmount, rankList);
  },

  handleChartTap(e) {
    const { rankList } = this.data;
    if (!rankList || rankList.length === 0) {
      return;
    }

    const totalAmount = rankList.reduce((sum, item) => sum + Number(item.amount || 0), 0);
    if (totalAmount <= 0) {
      return;
    }

    const width = this.canvasLogicalWidth || 440;
    const center = width / 2;
    const ringWidth = 20;
    const radius = width / 2 - 42;

    const x = e.detail.x;
    const y = e.detail.y;
    const dx = x - center;
    const dy = y - center;
    const distance = Math.sqrt(dx * dx + dy * dy);

    if (distance < radius - ringWidth / 2 || distance > radius + ringWidth / 2) {
      return;
    }

    let angle = Math.atan2(dy, dx) + Math.PI / 2;
    if (angle < 0) {
      angle += Math.PI * 2;
    }

    const totalPercent = rankList.reduce((sum, item) => sum + item.percent, 0) || 100;

    let start = 0;
    for (let i = 0; i < rankList.length; i += 1) {
      const item = rankList[i];
      let ratio = item.percent / totalPercent;
      if (i === rankList.length - 1) {
        const used = rankList.slice(0, i).reduce((sum, cur) => sum + cur.percent / totalPercent, 0);
        ratio = Math.max(0, 1 - used);
      }

      const end = start + ratio * Math.PI * 2;
      if (angle >= start && angle <= end) {
        this.setData({ activeSlice: item });
        return;
      }

      start = end;
    }
  },

  drawDonutChart(totalAmount, rankList) {
    if (!this.canvasNode || !this.canvasCtx) {
      return;
    }

    const canvas = this.canvasNode;
    const ctx = this.canvasCtx;
    const width = this.canvasLogicalWidth;
    const height = this.canvasLogicalHeight;
    const dpr = this.canvasDpr || 1;

    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    const centerX = width / 2;
    const centerY = height / 2;
    const radius = Math.min(width, height) / 2 - 42;

    ctx.clearRect(0, 0, width, height);
    ctx.lineWidth = 20;
    ctx.lineCap = 'butt';

    if (!totalAmount || totalAmount <= 0 || !rankList || rankList.length === 0) {
      ctx.beginPath();
      ctx.strokeStyle = '#E8E8E8';
      ctx.arc(centerX, centerY, radius, 0, Math.PI * 2, false);
      ctx.stroke();
    } else {
      let startAngle = -Math.PI / 2;
      const totalPercent = rankList.reduce((sum, item) => sum + item.percent, 0) || 100;

      rankList.forEach((item, index) => {
        let ratio = item.percent / totalPercent;
        if (index === rankList.length - 1) {
          const used = rankList
            .slice(0, index)
            .reduce((sum, cur) => sum + cur.percent / totalPercent, 0);
          ratio = Math.max(0, 1 - used);
        }

        const endAngle = startAngle + ratio * Math.PI * 2;

        ctx.beginPath();
        ctx.strokeStyle = item.color;
        ctx.arc(centerX, centerY, radius, startAngle, endAngle, false);
        ctx.stroke();

        startAngle = endAngle;
      });
    }

    const centerTitle = this.data.statType === 'expense' ? '总支出' : '总收入';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#9B9B9B';
    ctx.font = '14px sans-serif';
    ctx.fillText(centerTitle, centerX, centerY - 8);

    ctx.fillStyle = '#222222';
    ctx.font = '700 30px sans-serif';
    ctx.fillText(util.formatMoney(totalAmount || 0), centerX, centerY + 32);
  }
});
