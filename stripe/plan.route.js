router.post(
  "/",
  authenticateJwt,
  upload.single("file"),
  planController.createClientPlan
);

router.get("/", authenticateJwt, planController.getClientPlans);
