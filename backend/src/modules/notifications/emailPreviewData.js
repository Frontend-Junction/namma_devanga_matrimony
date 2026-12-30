// Entirely fictional; never reads actual member/payment data or sends emails.
const base={name:"Ananya (Demo)",matrimonyId:"NDM000125"};
const orderId="ndm_"+"a".repeat(32);
const paid={...base,orderId,planName:"Bandhana Plus",amountPaise:149900,transactionId:"DEMO-987654321",method:"UPI",
 confirmedAt:"2026-12-30T06:30:00.000Z",endsAt:"2027-06-30T06:30:00.000Z",contactLimit:100};
const term={...base,planName:"Bandhana Plus",endsAt:"2027-06-30T06:30:00.000Z"};
export const previewData=Object.freeze({
 EMAIL_OTP:{otp:"482619"},
 PROFILE_APPROVED:base,
 PROFILE_REJECTED:{...base,reason:"Please provide a clearer profile photo."},
 INTEREST_RECEIVED:{...base,count:5},
 INTEREST_ACCEPTED:base,
 PAYMENT_SUCCESS:paid,
 PAYMENT_FAILED:paid,
 REFUND_SUCCESS:{...paid,refundId:"ndr_"+"b".repeat(32),providerRefundId:"DEMO-REFUND",refundArn:"DEMO-ARN"},
 PLAN_EXPIRING_7D:term,PLAN_EXPIRING_1D:term,PLAN_EXPIRED:term,
 PASSWORD_RESET:{...base,token:"A".repeat(43),ttlMinutes:15},
});
