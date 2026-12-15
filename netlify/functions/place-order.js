'use strict';
const { placeOrder } = require('./_msd-order.js');
exports.handler = async (event) => {
  if (event.httpMethod && event.httpMethod !== 'POST') return { statusCode: 405, body: '' };
  return placeOrder(event);
};
