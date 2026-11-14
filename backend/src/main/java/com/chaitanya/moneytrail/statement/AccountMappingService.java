package com.chaitanya.moneytrail.statement;

import java.util.Optional;
import java.util.UUID;

public interface AccountMappingService {

    Optional<AccountMappingResponse> getMappingByAccountId(UUID accountId);

    AccountMappingResponse saveOrUpdateMapping(UUID accountId, AccountMappingRequest request);
}
