package com.chaitanya.moneytrail.account;

import java.util.List;
import java.util.UUID;

public interface AccountService {

    List<AccountResponse> getAllAccounts();

    AccountResponse getAccountById(UUID id);

    AccountResponse createAccount(AccountRequest request);

    AccountResponse updateAccount(UUID id, AccountRequest request);

    void deleteAccount(UUID id);
}
