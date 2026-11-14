package com.chaitanya.moneytrail.statement;

import com.chaitanya.moneytrail.account.Account;
import com.chaitanya.moneytrail.account.AccountRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.Optional;
import java.util.UUID;

@Service
@Transactional
public class AccountMappingServiceImpl implements AccountMappingService {

    private final AccountStatementMappingRepository mappingRepository;
    private final AccountRepository accountRepository;

    public AccountMappingServiceImpl(AccountStatementMappingRepository mappingRepository,
                                     AccountRepository accountRepository) {
        this.mappingRepository = mappingRepository;
        this.accountRepository = accountRepository;
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<AccountMappingResponse> getMappingByAccountId(UUID accountId) {
        return mappingRepository.findByAccountId(accountId)
                .map(AccountMappingResponse::fromEntity);
    }

    @Override
    public AccountMappingResponse saveOrUpdateMapping(UUID accountId, AccountMappingRequest request) {
        Account account = accountRepository.findById(accountId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Account not found: " + accountId));

        AccountStatementMapping mapping = mappingRepository.findByAccountId(accountId)
                .orElseGet(() -> AccountStatementMapping.builder().account(account).build());

        mapping.setDateColumn(request.getDateColumn());
        mapping.setDateFormat(request.getDateFormat());
        mapping.setDescriptionColumn(request.getDescriptionColumn());
        mapping.setDebitColumn(request.getDebitColumn());
        mapping.setCreditColumn(request.getCreditColumn());
        mapping.setAmountColumn(request.getAmountColumn());
        mapping.setTypeColumn(request.getTypeColumn());
        mapping.setBalanceColumn(request.getBalanceColumn());
        mapping.setHasHeader(request.isHasHeader());
        mapping.setSkipRows(request.getSkipRows());

        AccountStatementMapping saved = mappingRepository.save(mapping);
        return AccountMappingResponse.fromEntity(saved);
    }
}
