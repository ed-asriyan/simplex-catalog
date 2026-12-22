IMAGE_NAME=simplex-catalog-website
# The website component is outside this app: both are under src/, which the images are built from and the
# dev container mounts.
SRC=../..
DEV_RUN_PARAMS=--workdir /src/apps/website -v $(abspath ${SRC}):/src --rm -it
DEV_INSTALL_COMMAND=npm ci --prefix ../../components/website/implementation && npm ci
CI_RUN_PARAMS=--workdir /src/apps/website -v $(abspath ${SRC}):/src --rm
CI_INSTALL_COMMAND=npm ci --prefix ../../components/website/implementation && npm ci
ENV_FILE=.env
DOCKER_DEV_IMAGE_NAME=${IMAGE_NAME}-dev
DOCKER_STAGING_IMAGE_NAME=${IMAGE_NAME}-staging
DOCKER_PROD_BUNDLE_IMAGE_NAME=${IMAGE_NAME}-app
TMP_CONTAINER_NAME=${IMAGE_NAME}-tmp

build_dev_image:
	docker build -t ${DOCKER_DEV_IMAGE_NAME} --target dev -f Dockerfile ${SRC}

build_staging_image:
	docker build $$(./buildargs.sh ${ENV_FILE}) --build-arg NODE_ENV=staging -t ${DOCKER_STAGING_IMAGE_NAME} --target app -f Dockerfile ${SRC}

build_prod_bundle_image:
	docker build $$(./buildargs.sh ${ENV_FILE}) --build-arg NODE_ENV=production -t ${DOCKER_PROD_BUNDLE_IMAGE_NAME} --target bundle -f Dockerfile ${SRC}

dev_install: build_dev_image
	docker run ${DEV_RUN_PARAMS} ${DOCKER_DEV_IMAGE_NAME} sh -c "${DEV_INSTALL_COMMAND}"

dev_serve:
	docker run ${DEV_RUN_PARAMS} -p 5173:5173 --env-file ${ENV_FILE} ${DOCKER_DEV_IMAGE_NAME} npm run dev -- --host

dev_enter:
	docker run ${DEV_RUN_PARAMS} --env-file ${ENV_FILE} ${DOCKER_DEV_IMAGE_NAME} bash

ci_install: build_dev_image
	docker run ${CI_RUN_PARAMS} ${DOCKER_DEV_IMAGE_NAME} sh -c "${CI_INSTALL_COMMAND}"

staging_serve: build_staging_image
	docker run -it --rm -p 8080:80 ${DOCKER_STAGING_IMAGE_NAME}

prod_build_bundle: build_prod_bundle_image
	docker create --name ${TMP_CONTAINER_NAME} ${DOCKER_PROD_BUNDLE_IMAGE_NAME}
	docker cp ${TMP_CONTAINER_NAME}:/dist ./dist
	docker rm ${TMP_CONTAINER_NAME}
