const VERIFICATION_STATUS = Object.freeze({
  DRAFT: 'Draft',
  PENDING: 'Pending Verification',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  CORRECTION_REQUIRED: 'Correction Required',
});

const VERIFICATION_ENTITY_TYPES = Object.freeze({
  CHICK_MORTALITY: 'CHICK_MORTALITY',
  GROWER_MORTALITY: 'GROWER_MORTALITY',
  LAYER_MORTALITY: 'LAYER_MORTALITY',
  EGG_PRODUCTION: 'EGG_PRODUCTION',
  DAILY_LAYER_ENTRY: 'DAILY_LAYER_ENTRY',
  MANDAL_SALE: 'MANDAL_SALE',
  DIRECT_SALE: 'DIRECT_SALE',
  SALES_RETURN: 'SALES_RETURN',
});

const BATCH_STATUS = Object.freeze({
  ACTIVE: 'Active',
  TRANSFERRED: 'Transferred',
  SPLIT: 'Split',
  COMPLETED: 'Completed',
  CLOSED: 'Closed',
});

const EGG_CATEGORIES = Object.freeze({
  SINGLE_YOLK: 'singleYolk',
  DOUBLE_YOLK: 'doubleYolk',
  CRACKED: 'cracked',
  ROTTEN: 'rotten',
});

const SALEABLE_EGG_CATEGORIES = Object.freeze([
  EGG_CATEGORIES.SINGLE_YOLK,
  EGG_CATEGORIES.DOUBLE_YOLK,
  EGG_CATEGORIES.CRACKED,
]);

const STOCK_MOVEMENT_TYPES = Object.freeze({
  OPENING: 'OPENING',
  PRODUCTION: 'PRODUCTION',
  SALE_MANDAL: 'SALE_MANDAL',
  SALE_DIRECT: 'SALE_DIRECT',
  SALE_CANCELLATION: 'SALE_CANCELLATION',
  RETURN_APPROVED: 'RETURN_APPROVED',
  ADJUSTMENT_ADD: 'ADJUSTMENT_ADD',
  ADJUSTMENT_DEDUCT: 'ADJUSTMENT_DEDUCT',
  PURCHASE_RECEIPT: 'PURCHASE_RECEIPT',
  FEED_PRODUCTION_CONSUME: 'FEED_PRODUCTION_CONSUME',
  FEED_PRODUCTION_OUTPUT: 'FEED_PRODUCTION_OUTPUT',
});

const PAYMENT_STATUS = Object.freeze({
  UNPAID: 'Unpaid',
  PARTIAL: 'Partial',
  PAID: 'Paid',
  CANCELLED: 'Cancelled',
});

const PAYMENT_METHODS = Object.freeze([
  'Cash',
  'Bank Transfer',
  'UPI',
  'Cheque',
  'Card',
]);

const CUSTOMER_TYPES = Object.freeze(['Mandal', 'Direct', 'Both']);

const PURCHASE_STATUS = Object.freeze({
  DRAFT: 'Draft',
  PENDING_WEIGHMENT: 'Pending Weighment',
  PENDING_QUALITY: 'Pending Quality Check',
  QUALITY_PASSED: 'Quality Passed',
  REJECTED: 'Rejected',
  PENDING_APPROVAL: 'Pending Approval',
  FINALIZED: 'Finalized',
  RETURNED: 'Returned',
  CANCELLED: 'Cancelled',
});

const QUALITY_STATUS = Object.freeze({
  PENDING: 'Pending',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
});

const REJECTION_DECISION = Object.freeze({
  PENDING: 'Pending',
  RETURN_TO_SUPPLIER: 'Return to Supplier',
  ACCEPT_WITH_REBATE: 'Accept with Rebate',
});

const ATTENDANCE_STATUS = Object.freeze({
  PRESENT: 'Present',
  ABSENT: 'Absent',
  LEAVE: 'Leave',
  HALF_DAY: 'Half Day',
});

module.exports = {
  VERIFICATION_STATUS,
  VERIFICATION_ENTITY_TYPES,
  BATCH_STATUS,
  EGG_CATEGORIES,
  SALEABLE_EGG_CATEGORIES,
  STOCK_MOVEMENT_TYPES,
  PAYMENT_STATUS,
  PAYMENT_METHODS,
  CUSTOMER_TYPES,
  PURCHASE_STATUS,
  QUALITY_STATUS,
  REJECTION_DECISION,
  ATTENDANCE_STATUS,
};
