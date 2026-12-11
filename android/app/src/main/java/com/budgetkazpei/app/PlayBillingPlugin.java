package com.budgetkazpei.app;

import android.content.Intent;
import android.net.Uri;
import com.android.billingclient.api.*;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;
import java.util.List;
import java.util.Collections;
import java.util.stream.Collectors;
import java.util.function.Consumer;

@CapacitorPlugin(name = "PlayBilling")
public class PlayBillingPlugin extends Plugin {
    private static final String PRODUCT = "budgetkazpei-premium";
    private BillingClient client;
    private PluginCall checkout;
    private final List<Consumer<Boolean>> connectionWaiters = new ArrayList<>();

    @Override
    public void load() {
        client = BillingClient.newBuilder(getContext())
            .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
            .enableAutoServiceReconnection()
            .setListener((result, purchases) -> getActivity().runOnUiThread(() -> {
                PluginCall call = checkout;
                checkout = null;
                if (call == null) return;
                if (result.getResponseCode() == BillingClient.BillingResponseCode.OK && purchases != null) {
                    call.resolve(purchaseResult(purchases));
                } else {
                    reject(call, result);
                }
            }))
            .build();
    }

    private void reject(PluginCall call, BillingResult result) {
        call.reject("Google Play Billing", "play_" + result.getResponseCode());
    }

    private void connect(PluginCall call, Runnable action) {
        getActivity().runOnUiThread(() -> {
            if (client.isReady()) {
                action.run();
                return;
            }
            connectionWaiters.add(ready -> {
                if (ready) action.run();
                else call.reject("Google Play indisponible", "play_unavailable");
            });
            if (connectionWaiters.size() > 1) return;
            client.startConnection(new BillingClientStateListener() {
                public void onBillingSetupFinished(BillingResult result) {
                    finishConnection(result.getResponseCode() == BillingClient.BillingResponseCode.OK);
                }
                public void onBillingServiceDisconnected() {
                    finishConnection(false);
                }
            });
        });
    }

    private void finishConnection(boolean ready) {
        getActivity().runOnUiThread(() -> {
            var waiters = new ArrayList<>(connectionWaiters);
            connectionWaiters.clear();
            waiters.forEach(waiter -> waiter.accept(ready));
        });
    }

    private void product(PluginCall call, Consumer<ProductDetails> ready) {
        var item = QueryProductDetailsParams.Product.newBuilder()
            .setProductId(PRODUCT).setProductType(BillingClient.ProductType.SUBS).build();
        var params = QueryProductDetailsParams.newBuilder().setProductList(Collections.singletonList(item)).build();
        client.queryProductDetailsAsync(params, (result, details) -> {
            if (result.getResponseCode() != BillingClient.BillingResponseCode.OK) {
                reject(call, result);
            } else if (details.getProductDetailsList().isEmpty()) {
                call.reject("Abonnement indisponible", "play_product_unavailable");
            } else {
                ready.accept(details.getProductDetailsList().get(0));
            }
        });
    }

    private List<ProductDetails.SubscriptionOfferDetails> basePlans(ProductDetails product) {
        var offers = product.getSubscriptionOfferDetails();
        if (offers == null) return Collections.emptyList();
        return offers.stream().filter(offer -> offer.getOfferId() == null &&
            ("monthly".equals(offer.getBasePlanId()) || "annual".equals(offer.getBasePlanId()))).collect(Collectors.toList());
    }

    @PluginMethod
    public void offers(PluginCall call) {
        connect(call, () -> product(call, details -> {
            JSArray offers = new JSArray();
            for (var offer : basePlans(details)) {
                var phases = offer.getPricingPhases().getPricingPhaseList();
                if (phases.isEmpty()) continue;
                JSObject row = new JSObject();
                row.put("id", offer.getBasePlanId());
                row.put("price", phases.get(0).getFormattedPrice());
                offers.put(row);
            }
            JSObject response = new JSObject();
            response.put("offers", offers);
            call.resolve(response);
        }));
    }

    private JSObject purchaseResult(List<Purchase> purchases) {
        JSArray entries = new JSArray();
        for (Purchase purchase : purchases) {
            if (!purchase.getProducts().contains(PRODUCT)) continue;
            JSObject entry = new JSObject();
            entry.put("token", purchase.getPurchaseToken());
            entry.put("pending", purchase.getPurchaseState() != Purchase.PurchaseState.PURCHASED);
            entries.put(entry);
        }
        JSObject result = new JSObject();
        result.put("purchases", entries);
        return result;
    }

    @PluginMethod
    public void restore(PluginCall call) {
        connect(call, () -> client.queryPurchasesAsync(QueryPurchasesParams.newBuilder()
            .setProductType(BillingClient.ProductType.SUBS).build(), (result, purchases) -> {
                if (result.getResponseCode() == BillingClient.BillingResponseCode.OK) {
                    call.resolve(purchaseResult(purchases));
                } else reject(call, result);
            }));
    }

    @PluginMethod
    public void subscribe(PluginCall call) {
        String plan = call.getString("plan", "");
        String account = call.getString("account", "");
        if (!account.matches("[0-9a-f]{64}")) {
            call.reject("Compte BudgetKazPéi requis", "play_account_required");
            return;
        }
        connect(call, () -> product(call, details -> {
            var offer = basePlans(details).stream()
                .filter(row -> row.getBasePlanId().equals(plan)).findFirst();
            if (!offer.isPresent()) {
                call.reject("Formule indisponible", "play_product_unavailable");
                return;
            }
            var item = BillingFlowParams.ProductDetailsParams.newBuilder()
                .setProductDetails(details).setOfferToken(offer.get().getOfferToken()).build();
            var params = BillingFlowParams.newBuilder().setProductDetailsParamsList(Collections.singletonList(item))
                .setObfuscatedAccountId(account).build();

            getActivity().runOnUiThread(() -> {
                if (checkout != null) {
                    call.reject("Un paiement est déjà en cours", "play_busy");
                    return;
                }
                checkout = call;
                BillingResult result = client.launchBillingFlow(getActivity(), params);
                if (result.getResponseCode() != BillingClient.BillingResponseCode.OK) {
                    checkout = null;
                    reject(call, result);
                }
            });
        }));
    }

    @PluginMethod
    public void manage(PluginCall call) {
        try {
            var url = Uri.parse("https://play.google.com/store/account/subscriptions?sku=" +
                PRODUCT + "&package=" + getContext().getPackageName());
            getActivity().startActivity(new Intent(Intent.ACTION_VIEW, url));
            call.resolve();
        } catch (android.content.ActivityNotFoundException exception) {
            call.reject("Impossible d’ouvrir Google Play", "play_unavailable");
        }
    }

    @Override
    protected void handleOnDestroy() {
        client.endConnection();
    }
}
