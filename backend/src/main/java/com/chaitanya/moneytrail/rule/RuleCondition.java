package com.chaitanya.moneytrail.rule;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class RuleCondition {
    private RuleField field;
    private RuleOperator operator;
    private String value;
}
