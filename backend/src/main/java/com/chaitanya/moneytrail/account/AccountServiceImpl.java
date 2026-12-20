package com.chaitanya.moneytrail.account;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;

@Service
@Transactional
public class AccountServiceImpl implements AccountService {

    private final AccountRepository accountRepository;

    public AccountServiceImpl(AccountRepository accountRepository) {
        this.accountRepository = accountRepository;
    }

    @Override
    @Transactional(readOnly = true)
    public List<AccountResponse> getAllAccounts() {
        return accountRepository.findAll().stream()
                .map(AccountResponse::fromEntity)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public AccountResponse getAccountById(UUID id) {
        Account account = accountRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Account not found with ID: " + id));
        return AccountResponse.fromEntity(account);
    }

    @Override
    public AccountResponse createAccount(AccountRequest request) {
        Account account = Account.builder()
                .name(request.getName())
                .bankName(request.getBankName())
                .accountNumberLast4(request.getAccountNumberLast4())
                .accountType(request.getAccountType())
                .currency(request.getCurrency() != null ? request.getCurrency() : "INR")
                .build();

        Account saved = accountRepository.save(account);
        return AccountResponse.fromEntity(saved);
    }

    @Override
    public AccountResponse updateAccount(UUID id, AccountRequest request) {
        Account account = accountRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Account not found with ID: " + id));

        account.setName(request.getName());
        account.setBankName(request.getBankName());
        account.setAccountNumberLast4(request.getAccountNumberLast4());
        account.setAccountType(request.getAccountType());
        if (request.getCurrency() != null) {
            account.setCurrency(request.getCurrency());
        }

        Account updated = accountRepository.save(account);
        return AccountResponse.fromEntity(updated);
    }

    @Override
    public void deleteAccount(UUID id) {
        if (!accountRepository.existsById(id)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Account not found with ID: " + id);
        }
        accountRepository.deleteById(id);
    }
}
