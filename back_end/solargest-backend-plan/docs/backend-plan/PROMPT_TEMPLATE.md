# Prompt template (copy, replace XX, send to the agent — one step per conversation)

```
You are working on the Laravel back end of SolarGest, in the folder back_end/ of this repository.
1. Read docs/backend-plan/00_READ_FIRST.md completely. Its rules apply to everything you do.
2. Execute ONLY the step described in docs/backend-plan/PXX_....md. Do not start any other step.
3. Do exactly what the file says, in the order written. Do not add anything that is not in the file.
4. Run the "Verify" commands of the step. If something fails, fix it (max 3 tries), otherwise stop and report the exact error.
5. Run vendor/bin/pint, then commit with the message given at the top of the step file. Do not push.
6. Your final answer: the list of files created/changed, the output of the verify commands, and anything you were unsure about.
Previous steps are already done and committed. Do not modify files from previous steps except where the step file tells you to.
```

Tips for you (the human):
- Before P01, copy the folder `docs/` of this zip into the root of the repository (next to `back_end/` and `front_end/`) and commit it.
- After each step, check that `php artisan test` is green before sending the next step.
- If the agent reports a disagreement between a step and the contract, bring it back to the design conversation instead of letting the agent decide.
