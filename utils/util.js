const padZero = (value) => `${value}`.padStart(2, '0');

const formatDate = (date) => {
  const target = date instanceof Date ? date : new Date(date);
  const year = target.getFullYear();
  const month = padZero(target.getMonth() + 1);
  const day = padZero(target.getDate());

  return `${year}-${month}-${day}`;
};

const formatMonth = (date) => {
  const target = date instanceof Date ? date : new Date(date);
  const year = target.getFullYear();
  const month = padZero(target.getMonth() + 1);

  return `${year}-${month}`;
};

const formatMoney = (number) => {
  const value = Number(number);
  const safeValue = Number.isFinite(value) ? value : 0;

  return safeValue.toFixed(2);
};

module.exports = {
  formatDate,
  formatMonth,
  formatMoney
};
