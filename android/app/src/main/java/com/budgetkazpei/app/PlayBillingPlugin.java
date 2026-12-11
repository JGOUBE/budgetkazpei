package com.budgetkazpei.app;

import android.content.Intent;
import android.net.Uri;
import com.android.billingclient.api.*;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.Collections;
import java.util.List;

@CapacitorPlugin(name = "PlayBilling")
public class PlayBillingPlugin extends Plugin {
    private static final String PRODUCT = "budgetkazpei_premium";
    private BillingClient client;

    @Override public void load() {
        client = BillingClient.newBuilder(getContext())
            .setListener((result, purchases) -> {
                JSObject event = new JSObject();
                event.put("code", result.getResponseCode());
                event.put("purchases", serialize(purchases));
                notifyListeners("purchasesUpdated", event, true);
            })
            .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
            .enableAutoServiceReconnection()
            .build();
    }

    private JSArray serialize(List<Purchase> purchases) {
        JSArray array = new JSArray();
        if (purchases != null) for (Purchase purchase : purchases) {
            if (!purchase.getProducts().contains(PRODUCT)) continue;
            JSObject item = new JSObject();
            item.put("token", purchase.getPurchaseToken());
            item.put("state", purchase.getPurchaseState());
            item.put("acknowledged", purchase.isAcknowledged());
            array.put(item);
        }
        return array;
    }

    private void ready(PluginCall call, Runnable action) {
        getActivity().runOnUiThread(() -> {
            if (client.isReady()) { action.run(); return; }
            client.startConnection(new BillingClientStateListener() {
                @Override public void onBillingSetupFinished(BillingResult result) {
                    if (result.getResponseCode() == BillingClient.BillingResponseCode.OK) action.run();
                    else call.reject("Google Play Billing unavailable", "BILLING_UNAVAILABLE");
                }
                @Override public void onBillingServiceDisconnected() {}
            });
        });
    }

    private void product(PluginCall call, java.util.function.Consumer<ProductDetails> action) {
        ready(call, () -> {
            QueryProductDetailsParams params = QueryProductDetailsParams.newBuilder()
                .setProductList(Collections.singletonList(QueryProductDetailsParams.Product.newBuilder()
                    .setProductId(PRODUCT).setProductType(BillingClient.ProductType.SUBS).build())).build();
            client.queryProductDetailsAsync(params, (result, details) -> {
                if (result.getResponseCode() != BillingClient.BillingResponseCode.OK || details.getProductDetailsList().isEmpty()) {
                    call.reject("Subscription unavailable", "PRODUCT_UNAVAILABLE"); return;
                }
                action.accept(details.getProductDetailsList().get(0));
            });
        });
    }

    @PluginMethod public void offers(PluginCall call) {
        product(call, details -> {
            JSArray offers = new JSArray();
            if (details.getSubscriptionOfferDetails() != null)
                for (ProductDetails.SubscriptionOfferDetails offer : details.getSubscriptionOfferDetails()) {
                    if (offer.getOfferId() != null) continue;
                    if (!"mensuel".equals(offer.getBasePlanId()) && !"annuel".equals(offer.getBasePlanId())) continue;
                    JSObject item = new JSObject();
                    item.put("basePlan", offer.getBasePlanId());
                    JSArray phases = new JSArray();
                    for (ProductDetails.PricingPhase phase : offer.getPricingPhases().getPricingPhaseList()) {
                        JSObject price = new JSObject();
                        price.put("price", phase.getFormattedPrice());
                        price.put("period", phase.getBillingPeriod());
                        phases.put(price);
                    }
                    item.put("phases", phases);
                    offers.put(item);
                }
            JSObject out = new JSObject(); out.put("offers", offers); call.resolve(out);
        });
    }

    @PluginMethod public void purchase(PluginCall call) {
        String plan = call.getString("basePlan");
        String account = call.getString("accountId");
        if (!"mensuel".equals(plan) && !"annuel".equals(plan)) { call.reject("Invalid plan"); return; }
        if (account == null || !account.matches("[a-f0-9]{64}")) { call.reject("Account required"); return; }
        product(call, details -> {
            if (details.getSubscriptionOfferDetails() != null)
                for (ProductDetails.SubscriptionOfferDetails offer : details.getSubscriptionOfferDetails()) {
                    if (!plan.equals(offer.getBasePlanId()) || offer.getOfferId() != null) continue;
                    BillingFlowParams params = BillingFlowParams.newBuilder()
                        .setObfuscatedAccountId(account)
                        .setProductDetailsParamsList(Collections.singletonList(BillingFlowParams.ProductDetailsParams.newBuilder()
                            .setProductDetails(details).setOfferToken(offer.getOfferToken()).build())).build();
                    getActivity().runOnUiThread(() -> {
                        BillingResult result = client.launchBillingFlow(getActivity(), params);
                        if (result.getResponseCode() == BillingClient.BillingResponseCode.OK) call.resolve();
                        else call.reject("Unable to launch Google Play checkout", "CHECKOUT_FAILED");
                    });
                    return;
                }
            call.reject("Plan unavailable", "PLAN_UNAVAILABLE");
        });
    }

    @PluginMethod public void restore(PluginCall call) {
        ready(call, () -> client.queryPurchasesAsync(QueryPurchasesParams.newBuilder()
            .setProductType(BillingClient.ProductType.SUBS).build(), (result, purchases) -> {
                if (result.getResponseCode() != BillingClient.BillingResponseCode.OK) { call.reject("Unable to query purchases"); return; }
                JSObject out = new JSObject(); out.put("purchases", serialize(purchases)); call.resolve(out);
            }));
    }

    @PluginMethod public void manage(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            try {
                getActivity().startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("https://play.google.com/store/account/subscriptions?sku=" + PRODUCT + "&package=com.budgetkazpei.app")));
                call.resolve();
            } catch (Exception e) { call.reject("Unable to open subscriptions"); }
        });
    }

    @Override protected void handleOnDestroy() {
        if (client != null) client.endConnection();
        super.handleOnDestroy();
    }
}
