import {createCashfreeProvider} from "./providers/cashfree.provider.js";
import {readCashfreeCredentials,merchantFingerprint,unavailable} from "./payment.validation.js";
// Deliberately hard-coded provider registry; no arbitrary URLs from DB/client.
export function providerFor(account,config,order=null){
 if(account.environment!==config.mode)throw unavailable();
 const credentials=readCashfreeCredentials(account);
 if(order&&merchantFingerprint(account,credentials)!==order.merchant_fingerprint)throw unavailable();
 return {adapter:createCashfreeProvider({account,credentials,timeoutMs:config.timeoutMs}),credentials};
}
