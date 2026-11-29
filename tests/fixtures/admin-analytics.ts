/** Controlled text-only fixtures; no provider requests or payment calls. */
export async function seedAnalytics(
  database: any,
  schema: any,
  now = new Date()
) {
  const { user, aiTask, order, credit } = schema;
  const day = 86400000;
  for (let i = 0; i < 12; i++) {
    const id = `analytics-fixture-${i}`;
    const phase = i % 5;
    const createdAt = new Date(
      now.getTime() - (i < 5 ? 1 : i < 10 ? 4 : 45) * day + i * 1000
    );
    await database
      .insert(user)
      .values({
        id,
        name: `Analytics fixture ${i}`,
        email: `fixture-${i}@example.invalid`,
        emailVerified: phase > 0,
        utmSource: i < 5 ? 'google' : i < 10 ? 'newsletter' : '',
        locale: i < 5 ? 'en' : i < 10 ? 'zh' : 'ja',
        createdAt,
        updatedAt: createdAt,
      });
    if (phase >= 2) {
      for (let j = 0; j < (phase === 4 ? 2 : 1); j++) {
        const taskId = `${id}-task-${j}`;
        await database
          .insert(aiTask)
          .values({
            id: taskId,
            userId: id,
            mediaType: 'image',
            provider: 'apimart',
            model: 'fixture-only',
            prompt: 'text-only fixture',
            scene: j ? 'apparel-recolor' : 'apparel-ghost',
            status: j ? 'failed' : 'success',
            costCredits: 5,
            creditId: `${taskId}-credit`,
            createdAt: new Date(createdAt.getTime() + 2000),
            updatedAt: now,
          });
        await database
          .insert(credit)
          .values({
            id: `${taskId}-credit`,
            userId: id,
            transactionNo: `${taskId}-credit`,
            transactionType: 'consume',
            credits: -5,
            status: j ? 'deleted' : 'active',
            createdAt: new Date(createdAt.getTime() + 2000),
            updatedAt: now,
          });
      }
    }
    if (phase >= 3) {
      for (let j = 0; j < (phase === 4 ? 2 : 1); j++) {
        await database
          .insert(order)
          .values({
            id: `${id}-order-${j}`,
            orderNo: `${id}-order-${j}`,
            userId: id,
            status: phase === 4 ? 'paid' : 'failed',
            amount: 999,
            currency: 'eur',
            paymentAmount: phase === 4 ? 1200 : null,
            paymentCurrency: i < 5 ? 'usd' : 'cny',
            paymentProvider: 'fixture-only',
            checkoutInfo: '{}',
            paidAt: phase === 4 ? new Date(createdAt.getTime() + 4000) : null,
            createdAt: new Date(createdAt.getTime() + 3000),
            updatedAt: now,
          });
      }
    }
  }
}
