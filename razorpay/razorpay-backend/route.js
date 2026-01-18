// Add below routes in payment related module.

router.post('/payment/:planId',
    authenticateJwt,
    clientController.makePayment
);

router.post('/payment-verification',
    authenticateJwt,
    clientController.verifyPayment
);
