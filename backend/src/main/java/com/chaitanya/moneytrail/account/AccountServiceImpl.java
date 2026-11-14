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
        // TODO (Mentorship Task 2.1 - Step 1):
        // 1. Fetch all accounts using accountRepository.findAll()
        // 2. Map the List<Account> to List<AccountResponse> using .stream() and AccountResponse::fromEntity
        // 3. Return the mapped list
        return accountRepository.findAll().stream()
                .map(AccountResponse::fromEntity)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public AccountResponse getAccountById(UUID id) {
        // TODO (Mentorship Task 2.1 - Step 2):
        // 1. Find account by id using accountRepository.findById(id)
        // 2. If not found, throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Account not found with ID: " + id)
        // 3. Return AccountResponse.fromEntity(account)
        Account account = accountRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Account not found with ID: " + id));
        return AccountResponse.fromEntity(account);
    }

    @Override
    public AccountResponse createAccount(AccountRequest request) {
        // TODO (Mentorship Task 2.1 - Step 3):
        // 1. Instantiate a new Account entity using the request fields (name, bankName, accountNumberLast4, accountType, currency)
        // 2. Save it via accountRepository.save(account)
        // 3. Return AccountResponse.fromEntity(savedAccount)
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
        // TODO (Mentorship Task 2.1 - Step 4):
        // 1. Retrieve the existing account or throw 404 NOT_FOUND
        // 2. Update its mutable fields (name, bankName, accountNumberLast4, accountType)
        // 3. Save and return updated AccountResponse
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
        // TODO (Mentorship Task 2.1 - Step 5):
        // 1. Verify if account exists using accountRepository.existsById(id)
        // 2. If not found, throw 404 NOT_FOUND
        // 3. Delete using accountRepository.deleteById(id)
        if (!accountRepository.existsById(id)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Account not found with ID: " + id);
        }
        accountRepository.deleteById(id);
    }
}
