import { Router, Request, Response } from "express";
import {
  getCartItems,
  getCartTotal,
  clearCart,
} from "../services/cart";
import { createPayPalOrder, capturePayPalOrder, isPayPalConfigured, verifyPayPalConnection } from "../services/paypal";
import {
  createPayPalOrderRecord,
  createCryptoOrder,
  completeCryptoOrder,
  completePayPalOrder,
  getCryptoOrder,
} from "../services/orders";
import { getCryptoConfig, isValidTxHash, verifyBscUsdtTransfer } from "../services/crypto";
import { logEvent } from "../services/analytics";
import { config } from "../config";

const router = Router();

router.post("/create", async (req: Request, res: Response) => {
  try {
    if (!isPayPalConfigured()) {
      res.status(503).json({
        error: "PayPal not configured. Use USDT (BEP20) payment instead.",
        merchantEmail: config.paypalMerchantEmail,
        cryptoAvailable: true,
      });
      return;
    }

    const items = await getCartItems(req.sessionId);
    if (items.length === 0) {
      res.status(400).json({ error: "Cart is empty" });
      return;
    }

    const total = await getCartTotal(req.sessionId);

    await logEvent(
      { type: "checkout_start", sessionId: req.sessionId, total },
      req.sessionId
    );

    const { orderId, approvalUrl } = await createPayPalOrder(items, total);
    await createPayPalOrderRecord(req.sessionId, items, total, orderId);

    res.json({
      paypalOrderId: orderId,
      approvalUrl,
      total,
      merchantEmail: config.paypalMerchantEmail,
      sessionId: req.sessionId,
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.post("/capture", async (req: Request, res: Response) => {
  try {
    const { paypalOrderId } = req.body;
    if (!paypalOrderId) {
      res.status(400).json({ error: "paypalOrderId is required" });
      return;
    }

    const result = await capturePayPalOrder(paypalOrderId);
    const orderId = await completePayPalOrder(paypalOrderId);
    const cartTotal = await getCartTotal(req.sessionId);

    if (result.status === "COMPLETED") {
      await logEvent(
        {
          type: "checkout_complete",
          sessionId: req.sessionId,
          orderId: orderId ?? paypalOrderId,
          total: cartTotal,
        },
        req.sessionId
      );
      await clearCart(req.sessionId);

      res.json({
        status: "completed",
        orderId,
        paypalOrderId,
        captureId: result.captureId,
        merchantEmail: config.paypalMerchantEmail,
      });
      return;
    }

    res.status(400).json({ status: result.status, error: "Payment not completed" });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.get("/config", async (_req: Request, res: Response) => {
  const crypto = getCryptoConfig();
  const paypalConfigured = isPayPalConfigured();
  const paypalConnected = paypalConfigured ? await verifyPayPalConnection() : false;

  res.json({
    merchantEmail: config.paypalMerchantEmail,
    mode: config.paypalMode,
    paypalConfigured,
    paypalConnected,
    crypto: {
      ...crypto,
      available: true,
    },
  });
});

router.get("/crypto/config", (_req: Request, res: Response) => {
  res.json(getCryptoConfig());
});

router.post("/crypto/create", async (req: Request, res: Response) => {
  try {
    const items = await getCartItems(req.sessionId);
    if (items.length === 0) {
      res.status(400).json({ error: "Cart is empty" });
      return;
    }

    const totalJpy = await getCartTotal(req.sessionId);

    await logEvent(
      { type: "checkout_start", sessionId: req.sessionId, total: totalJpy },
      req.sessionId
    );

    const order = await createCryptoOrder(req.sessionId, items, totalJpy);

    res.json({
      ...order,
      paymentUrl: `${config.frontendUrl}/checkout/crypto?orderId=${order.orderId}`,
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.get("/crypto/:orderId", async (req: Request, res: Response) => {
  try {
    const order = await getCryptoOrder(String(req.params.orderId));
    if (!order || order.sessionId !== req.sessionId) {
      res.status(404).json({ error: "Order not found" });
      return;
    }

    const crypto = getCryptoConfig();
    res.json({
      orderId: order.id,
      totalJpy: order.totalJpy,
      usdtAmount: order.usdtAmount,
      walletAddress: crypto.walletAddress,
      currency: crypto.currency,
      network: crypto.network,
      status: order.status,
      cryptoTxHash: order.cryptoTxHash,
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

router.post("/crypto/confirm", async (req: Request, res: Response) => {
  try {
    const { orderId, txHash } = req.body;
    if (!orderId || !txHash) {
      res.status(400).json({ error: "orderId and txHash are required" });
      return;
    }

    if (!isValidTxHash(txHash)) {
      res.status(400).json({ error: "Invalid transaction hash format" });
      return;
    }

    const order = await getCryptoOrder(orderId);
    if (!order || order.sessionId !== req.sessionId) {
      res.status(404).json({ error: "Order not found" });
      return;
    }

    if (order.status === "completed") {
      res.json({ status: "completed", orderId, message: "Already confirmed" });
      return;
    }

    const crypto = getCryptoConfig();
    const verification = await verifyBscUsdtTransfer(
      txHash,
      crypto.walletAddress,
      order.usdtAmount
    );

    if (!verification.valid) {
      res.status(400).json({
        error: verification.reason ?? "Payment verification failed",
        hint: "Ensure you sent USDT on BEP20 (BSC) to the correct wallet address.",
      });
      return;
    }

    await completeCryptoOrder(orderId, txHash);
    await clearCart(req.sessionId);

    await logEvent(
      {
        type: "checkout_complete",
        sessionId: req.sessionId,
        orderId,
        total: order.totalJpy,
      },
      req.sessionId
    );

    res.json({
      status: "completed",
      orderId,
      txHash,
      paymentMethod: "crypto",
    });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message });
  }
});

export default router;
