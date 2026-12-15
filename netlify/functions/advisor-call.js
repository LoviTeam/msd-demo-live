'use strict';
const { advisorCall } = require('./_msd-order.js');
exports.handler = async (event) => {
  if (event.httpMethod && event.httpMethod !== 'POST') return { statusCode: 405, body: '' };
  return advisorCall(event);
};
