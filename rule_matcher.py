"""FIRO-B score rule lookup; no untrusted exec/eval and no remote API calls.
Research prototype only. Authored narratives are NOT validated interpretations.
"""
import ast
import json
import re
from pathlib import Path

KEYS=("eI","wI","eC","wC","eA","wA")
POLICY_WEIGHT={"CORE_DRAFT":4,"SUPPORT_DRAFT":3,"OPTIONAL_DRAFT":2,
               "EXPLORATORY_HOLD":0,"SYSTEM_EXCLUDE":0}

def validated_scores(payload):
    if not isinstance(payload,dict) or any(k not in payload for k in KEYS):
        raise ValueError("Input requires all six scores")
    out={}
    for k in KEYS:
        v=payload[k]
        if type(v) is not int or not 0<=v<=9:
            raise ValueError(f"{k} must be an integer from 0 to 9; got {v!r}")
        out[k]=v
    return out

def score_summary(x):
    x=validated_scores(x)
    ti=x["eI"]+x["wI"];tc=x["eC"]+x["wC"];ta=x["eA"]+x["wA"]
    te=x["eI"]+x["eC"]+x["eA"];tw=x["wI"]+x["wC"]+x["wA"]
    gaps={"Inclusion":x["eI"]-x["wI"],"Control":x["eC"]-x["wC"],
          "Affection":x["eA"]-x["wA"]}
    return {"TI":ti,"TC":tc,"TA":ta,"TE":te,"TW":tw,"ON":te+tw,
            "signed_gaps":gaps,"absolute_gap_index":sum(abs(g) for g in gaps.values())}

def normalize(raw):
    if raw.strip().upper()=="ALWAYS": return "True"
    x=re.sub(r"\bAND\b","and",raw,flags=re.I)
    x=re.sub(r"\bOR\b","or",x,flags=re.I)
    x=re.sub(r"\bABS\s*\(","abs(",x,flags=re.I)
    x=x.replace("<>","!=")
    return re.sub(r"(?<![!<>=])=(?!=)","==",x)

def calculate(n,context):
    """Interpreter of restricted Python expression tree; never uses eval."""
    if isinstance(n,ast.Expression):return calculate(n.body,context)
    if isinstance(n,ast.Constant) and type(n.value) in (int,bool):return n.value
    if isinstance(n,ast.Name) and n.id in KEYS:return context[n.id]
    if isinstance(n,ast.BoolOp):
        if isinstance(n.op,ast.And):return all(calculate(z,context) for z in n.values)
        if isinstance(n.op,ast.Or):return any(calculate(z,context) for z in n.values)
    if isinstance(n,ast.BinOp):
        a,b=calculate(n.left,context),calculate(n.right,context)
        if isinstance(n.op,ast.Add):return a+b
        if isinstance(n.op,ast.Sub):return a-b
    if isinstance(n,ast.UnaryOp):
        if isinstance(n.op,ast.USub):return -calculate(n.operand,context)
        if isinstance(n.op,ast.UAdd):return calculate(n.operand,context)
    if (isinstance(n,ast.Call) and isinstance(n.func,ast.Name)
            and n.func.id=="abs" and len(n.args)==1 and not n.keywords):
        return abs(calculate(n.args[0],context))
    if isinstance(n,ast.Compare):
        lhs=calculate(n.left,context)
        for op,rhs_expr in zip(n.ops,n.comparators):
            rhs=calculate(rhs_expr,context)
            if isinstance(op,ast.Lt): ok=lhs<rhs
            elif isinstance(op,ast.LtE): ok=lhs<=rhs
            elif isinstance(op,ast.Gt): ok=lhs>rhs
            elif isinstance(op,ast.GtE): ok=lhs>=rhs
            elif isinstance(op,ast.Eq): ok=lhs==rhs
            elif isinstance(op,ast.NotEq): ok=lhs!=rhs
            else: raise ValueError("Disallowed comparison operator")
            if not ok: return False
            lhs=rhs
        return True
    raise ValueError("Unapproved or malformed expression")

def eval_rule(expression,x):
    normalized=normalize(expression)
    tree=ast.parse(normalized,mode="eval")
    return bool(calculate(tree,validated_scores(x)))

def load_rules(filename=None):
    filename=filename or Path(__file__).with_name("rules.json")
    package=json.loads(Path(filename).read_text(encoding="utf-8"))
    assert package["schema_version"]=="2.1.0"
    ids=[r["rule_id"] for r in package["rules"]]
    if len(ids)!=len(set(ids)):raise ValueError("Duplicate rule IDs")
    return package["rules"]

def match_all(scores,rules):
    x=validated_scores(scores)
    return [r for r in rules if r["rule_layer"]!="GOVERNANCE"
            and eval_rule(r["condition_expression"],x)]

def assert_classification_coverage(matched):
    for dim in ("Inclusion","Control","Affection"):
        for layer,expected in (("INDIVIDUAL",2),("PAIR_COMBINATION",1),
                               ("GAP_MAGNITUDE",1),("GAP_DIRECTION",1),
                               ("DIMENSION_TOTAL",1)):
            count=sum(r["dimension"]==dim and r["rule_layer"]==layer for r in matched)
            if count!=expected:
                raise ValueError(f"Coverage failed: {dim} {layer} expected {expected}, got {count}")
    for layer,needed in (("GLOBAL_TOTAL",2),("OVERALL_NEED",1),("DOMINANCE",1)):
        if sum(r["rule_layer"]==layer for r in matched)!=needed:
            raise ValueError(f"Coverage failed for {layer}")

def report_context(scores,rules,prototype=False):
    """Only approved rules for real users; draft rules only for synthetic demo."""
    x=validated_scores(scores)
    matches=match_all(x,rules)
    assert_classification_coverage(matches)
    if prototype:
        allowed=[r for r in matches if POLICY_WEIGHT.get(r["report_policy"],0)>0]
    else:
        allowed=[r for r in matches if r["review_status"]=="APPROVED"
                 and POLICY_WEIGHT.get(r["report_policy"],0)>0
                 and r.get("practitioner_signoff_v21")=="APPROVED"
                 and r.get("source_verification_v21")=="VERIFIED"
                 and r.get("real_participant_release_v21")=="ALLOWED"
                 and r.get("usage_rights")=="CLEARED"]
        core_count=sum(r["report_policy"]=="CORE_DRAFT" for r in allowed)
        if core_count!=13:
            raise PermissionError(
                f"Production blocked: {core_count}/13 mandatory core matches are practitioner-approved"
            )
    # Avoid flooding LLM with optional rules. Mandatory numeric/profile concepts stay included.
    core=[r for r in allowed if r["report_policy"]=="CORE_DRAFT"]
    support=sorted([r for r in allowed if r["report_policy"]=="SUPPORT_DRAFT"],
                   key=lambda r:-int(r["priority"]))[:9]
    optional=sorted([r for r in allowed if r["report_policy"]=="OPTIONAL_DRAFT"],
                    key=lambda r:-int(r["priority"]))[:4]
    selected=core+support+optional
    fields=("rule_id","rule_layer","dimension","profile_label","behavioral_description",
            "strengths","areas_for_improvement","evidence_class","source_ids",
            "review_status","claim_strength","report_slot_v21","source_locator",
            "evidence_gate_v21","source_verification_v21")
    context=[{k:r[k] for k in fields} for r in selected]
    return {"scores":x,"score_summary":score_summary(x),
            "matched_rule_ids":[r["rule_id"] for r in matches],
            "report_rule_ids":[r["rule_id"] for r in selected],
            "report_context":context,
            "prototype":prototype, "rulebook_version":"2.1.0",
            "limitations":"Draft FIRO-B-informed insights; not an authorized or practitioner-validated FIRO-B report."}

def test_rulebook():
    import random
    rs=load_rules()
    assert len(rs)==228
    for r in rs:
        eval_rule(r["condition_expression"],{k:5 for k in KEYS})
    for e in range(10):
        for w in range(10):
            for d in range(3):
                x={k:5 for k in KEYS}
                x[KEYS[2*d]]=e;x[KEYS[2*d+1]]=w
                mm=match_all(x,rs)
                assert_classification_coverage(mm)
    rng=random.Random(20261102)
    for _ in range(2000):
        x={k:rng.randrange(10) for k in KEYS}
        assert_classification_coverage(match_all(x,rs))
    for wrong in ({"eI":True,"wI":1,"eC":2,"wC":3,"eA":4,"wA":5},
                  {"eI":5.0,"wI":1,"eC":2,"wC":3,"eA":4,"wA":5}):
        try:validated_scores(wrong)
        except ValueError:pass
        else:raise AssertionError("Accepted invalid score")
    try:
        report_context({k:5 for k in KEYS},rs,prototype=False)
    except PermissionError: pass
    else: raise AssertionError("Production rule approval gate failed to block draft workbook")
    return "PASS: 228 predicates, 300 dimension pair checks, 2000 synthetic profiles; production gate BLOCKED"

if __name__=="__main__":
    print(test_rulebook())
    demo=report_context({"eI":3,"wI":7,"eC":5,"wC":2,"eA":6,"wA":8},load_rules(),prototype=True)
    print("Sample ON=",demo["score_summary"]["ON"],"matched=",len(demo["matched_rule_ids"]),
          "passed_to_model=",len(demo["report_context"]))
