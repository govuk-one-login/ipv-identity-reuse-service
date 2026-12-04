TARGET_DIR := node_modules

find-up = $(if $(wildcard $(2)/$(1)),\
    $(2), \
    $(if $(patsubst /,,$(2)),\
        $(call find-up,$(1),$(patsubst %/,%,$(dir $(2)))),\
    )\
)

PROJECT_ROOT := $(strip $(call find-up,$(TARGET_DIR),$(MAKEFILE_LIST)))

build-GovUKFrontEndLayer:
	@if [ ! -n "$(PROJECT_ROOT)" ]; then \
		echo "The node_modules folder was not found."; \
		exit 1; \
	fi

	mkdir -p $(ARTIFACTS_DIR)/nodejs/node_modules/@govuk-one-login
	cp -R $(PROJECT_ROOT)/node_modules/govuk-frontend $(ARTIFACTS_DIR)/nodejs/node_modules/govuk-frontend
	cp -R $(PROJECT_ROOT)/node_modules/@govuk-one-login/frontend-ui $(ARTIFACTS_DIR)/nodejs/node_modules/@govuk-one-login/frontend-ui
	cp -R $(PROJECT_ROOT)/node_modules/@govuk-one-login/frontend-analytics $(ARTIFACTS_DIR)/nodejs/node_modules/@govuk-one-login/frontend-analytics
	cp -R $(PROJECT_ROOT)/node_modules/@govuk-one-login/frontend-device-intelligence $(ARTIFACTS_DIR)/nodejs/node_modules/@govuk-one-login/frontend-device-intelligence
