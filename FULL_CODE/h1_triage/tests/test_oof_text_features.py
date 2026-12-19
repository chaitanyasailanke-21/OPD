from FULL_CODE.h1_triage.honest_eval import _vectorize_fold


def test_fold_vectorizer_does_not_learn_holdout_only_vocabulary():
    training_text = ["common fever cough", "common fever pain"] * 4
    holdout_text = ["holdoutonlytoken rare phrase"] * 3

    _, holdout_matrix, fitted = _vectorize_fold(training_text, holdout_text)

    word_vocabulary = fitted.transformer_list[0][1].vocabulary_
    assert "holdoutonlytoken" not in word_vocabulary
    expected_columns = sum(
        len(vectorizer.vocabulary_) for _, vectorizer in fitted.transformer_list
    )
    assert holdout_matrix.shape[1] == expected_columns
