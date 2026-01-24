router.get('/plans/:clientId',
    authenticateJwt,
    paymentController.getPaymentPlansByClientId
);

router.post('/buy-plan/:planId',
    authenticateJwt,
    paymentController.buyPlanStripe
);