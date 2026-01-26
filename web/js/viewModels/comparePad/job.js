define(['ojs/ojcore', 'knockout', 'jquery','appController','ojs/ojarraydataprovider', "ojs/ojlistdataproviderview",
    "ojs/ojkeyset",'ojs/ojknockout',    
    "ojs/ojbutton", "ojs/ojmenu", "ojs/ojoption", "ojs/ojpopup", "ojs/ojformlayout",
    "ojs/ojselectsingle", "ojs/ojinputtext",  "ojs/ojinputnumber", 'ojs/ojvalidationgroup', "ojs/ojprogress-circle",
    "ojs/ojtable", "ojs/ojtrain", "ojs/ojswitch", "ojs/ojradioset", "ojs/ojcheckboxset", "ojs/ojtable", "ojs/ojmessages",
    "ojs/ojfilmstrip", "ojs/ojmasonrylayout", "ojs/ojaccordion"
    ],
    function (oj, ko, $,app, ArrayDataProvider, ListDataProviderView, ojkeyset_1) {
        class AgentJobsModel {
            constructor(args) {
                var self = this;
                self.DepName = args.DepName;
                self.token = ko.observable();
                self.jobValid = ko.observable();

                self.messages = ko.observableArray([]);
                self.messagesDataprovider = new ArrayDataProvider(self.messages, {
                   keyAttributes: 'id'
                });

                self.getVeridataToken = ()=>{
                    return $.ajax({
                        url: self.DepName() + "/getVeridataToken",
                        type: 'GET',
                        timeout: sessionStorage.getItem("timeInetrval"),
                        context: self,
                        error: function (xhr, textStatus, errorThrown) {
                            if (textStatus === 'timeout' || textStatus === 'error') {
                                console.error("❌ Token request failed:", textStatus, errorThrown);
                            }
                        }
                    });
                }

                self.initToken = () => {
                    if (self.token()) {
                        return Promise.resolve(self.token());
                    }

                    return self.getVeridataToken().then(function (data) {
                        const token = data.token || data;
                        self.token(token);                  
                        return token;
                    })
                    .catch(function (err) {
                        console.error("❌ Failed to get token:", err);
                        return Promise.reject(err);
                    });
                };

                self.profilesArray = ko.observableArray();
                self.getProfiles = ()=>{
                    const fetchProfiles = (token, retry = false) => {
                        return $.ajax({
                            url: self.DepName() + "/getVeridataProfiles",
                            type: 'POST',
                            data: JSON.stringify({
                                token: token
                            }),
                            contentType: 'application/json', 
                            dataType: 'json',
                            timeout: sessionStorage.getItem("timeInetrval"),
                            context: self
                        })
                        .then(function (profiles) {                         
                            const formattedProfiles = profiles.map(pro => ({
                                id: pro.id,
                                name: pro.name,
                                label: pro.name,
                                value: pro.id
                            }));
                            self.profilesArray(formattedProfiles)
                        })
                        .catch(function (err) {
                            console.error("❌ Error in flow:", err);
                            if (err.status === 401 && !retry) {
                                console.warn("⚠️ Token expired. Regenerating token and retrying...");
                                self.token(null); // clear cached token
                                return self.initToken()
                                    .then(newToken => fetchProfiles(newToken, true))
                                    .catch(tokenErr => {
                                        console.error("❌ Failed to refresh token:", tokenErr);
                                    });
                            } 
                        });
                    }
                    self.initToken()
                        .then(token => fetchProfiles(token))
                        .catch(err => {
                            console.error("❌ Failed to initialize token:", err);
                        });
                }
                self.profilesDp = new ArrayDataProvider(self.profilesArray, {
                    keyAttributes: 'value'
                });


                self.currDetailPage = ko.observable({ index: 0 });

                self.masterClick = (index, id) => {
                    self.currDetailPage({ index: index });     
                    self.isJobModified(false)               
                    self.jobId(id)
                    self.getJobDetails()
                };

                self.jobName = ko.observable();
                self.jobDescription = ko.observable();
                self.jobProfileId = ko.observable();
                self.jobId = ko.observable();

                self.blockSpace = (event) => {
                    if (event.detail && event.detail.data === " ") {
                        event.preventDefault();
                    }
                };

                self.noSpaceValidator = [{
                    validate: (value) => {
                        if (/\s/.test(value)) {
                        throw new Error("Job name must not contain spaces");
                        }
                        return true;
                    }
                }];

                self.jobArray = ko.observableArray()
                self.getJobs = () => {
                    const busyContext = oj.Context.getPageContext().getBusyContext();
                    busyContext.whenReady().then(() => {
                        let popup = document.getElementById('popup2');
                        if (popup) popup.open();
                        const fetchJobs = (token, retry = false) => {
                            return $.ajax({
                                url: self.DepName() + "/getVeridataJobs",
                                type: 'POST',
                                data: JSON.stringify({ token: token }),
                                contentType: 'application/json',
                                dataType: 'json',
                                timeout: sessionStorage.getItem("timeInetrval"),
                                context: self
                            })
                            .then((jobs) => {
                                const profiles = self.profilesArray();
                                const mappedJobs = jobs.map(job => {
                                    const profile = profiles.find(p => p.id === job.profileId);
                                    const d = new Date(job.createdOn);
                                    const formatted =
                                        d.getDate().toString().padStart(2, '0') + '-' +
                                        (d.getMonth() + 1).toString().padStart(2, '0') + '-' +
                                        d.getFullYear() + ' ' +
                                        d.getHours().toString().padStart(2, '0') + ':' +
                                        d.getMinutes().toString().padStart(2, '0') + ':' +
                                        d.getSeconds().toString().padStart(2, '0');

                                    return {
                                        ...job,
                                        profileName: profile ? profile.name : "Unknown Profile",
                                        createdOnFormatted: formatted
                                    };
                                });

                                if(mappedJobs[0].id){
                                    self.jobId(mappedJobs[0].id);
                                    if (self.jobId()) {
                                        self.getJobDetails();
                                    }
                                }

                                self.jobArray(mappedJobs);
                                if (popup) popup.close();
                            })
                            .catch(err => {
                                if (err.status === 401 && !retry) {
                                    console.warn("Token expired. Refreshing...");
                                    self.token(null);
                                    return self.initToken()
                                        .then(newToken => fetchJobs(newToken, true));
                                } else {
                                    console.error(err);
                                    if (popup) popup.close();
                                }
                            });
                        };
                        self.initToken().then(token => fetchJobs(token));
                    });
                };

                self.jobProvider = new ArrayDataProvider(self.jobArray, {
                    keyAttributes: 'id'
                });

                self.currentJobName = ko.observable()
                self.currentJobDescription = ko.observable()
                self.currentJobProfileId = ko.observable()
                self.currentJobGroupArray = ko.observableArray()
                self.isJobModified = ko.observable(false);

                self.onFieldChanged = () => {
                    self.isJobModified(true);
                };
               
                self.getJobDetails = () => {
                    let popup = document.getElementById('popup2');
                    if (popup) popup.open();
                    const fetchJobDetails = (token, retry = false) => {
                        return $.ajax({
                            url: self.DepName() + "/getVeridataJobDetails",
                            type: 'POST',
                            data: JSON.stringify({ 
                                jobId: self.jobId(),
                                token: token 
                            }),
                            contentType: 'application/json',
                            dataType: 'json',
                            timeout: sessionStorage.getItem("timeInetrval"),
                            context: self
                        })
                        .then(function (response) {
                            self.currentJobName(response.name)
                            self.currentJobDescription(response.description)
                            self.currentJobProfileId(response.profileId)    
                            self.currentJobGroupArray(response.groups)    
                            self.isJobModified(false)
                            self.getAllGroupsComparePairs();
                            if (popup) popup.close();
                        })
                        .catch(function (err) {
                            if (err.status === 401 && !retry) {
                                console.warn("⚠️ Token expired. Regenerating token and retrying...");
                                self.token(null);
                                return self.initToken()
                                    .then(newToken => fetchJobDetails(newToken, true))
                                    .catch(tokenErr => {
                                        console.error("❌ Failed to refresh token:", tokenErr);
                                    });
                            } else {
                                console.error("❌ Request failed permanently:", err);
                            }
                            if (popup) popup.close();
                        });
                    };
                    self.initToken()
                        .then(token => fetchJobDetails(token))
                        .catch(err => {
                            console.error("❌ Failed to initialize token:", err);
                        });
                };

                self.updateJobDetails = () => {
                    let popup = document.getElementById('popup2');
                    if (popup) popup.open();
                    const groupIds = self.currentJobGroupArray().map(g => g.id);

                    const putJobDetails = (token, retry = false) => {
                        return $.ajax({
                            url: self.DepName() + "/updateVeridataJob",
                            type: 'POST',
                            data: JSON.stringify({ 
                                jobId: self.jobId(),
                                description: self.currentJobDescription(),
                                profileId: self.currentJobProfileId(),
                                groups: groupIds,
                                token: token 
                            }),
                            contentType: 'application/json',
                            dataType: 'json',
                            timeout: sessionStorage.getItem("timeInetrval"),
                            context: self
                        })
                        .then(function (response) {                       
                            if (popup) popup.close();
                            self.messages.push({
                                severity: "Success",
                                summary: "Job update Successfully",
                                autoTimeout: 6000
                            });
                        })
                        .catch(function (err) {
                            if (err.status === 401 && !retry) {
                                console.warn("⚠️ Token expired. Regenerating token and retrying...");
                                self.token(null);
                                return self.initToken()
                                    .then(newToken => putJobDetails(newToken, true))
                                    .catch(tokenErr => {
                                        console.error("❌ Failed to refresh token:", tokenErr);
                                    });
                            } else {
                                console.error("❌ Request failed permanently:", err);
                            }
                            if (popup) popup.close();
                        });
                    };
                    self.initToken()
                        .then(token => putJobDetails(token))
                        .catch(err => {
                            console.error("❌ Failed to initialize token:", err);
                        });
                };

                self.allGroupComparePairs = ko.observableArray([]);
                self.getAllGroupsComparePairs = () => {
                    let popup = document.getElementById('popup2');
                    if (popup) popup.open();

                    const groups = self.currentJobGroupArray();
                    
                    if (!groups || groups.length === 0) {
                        console.warn("No groups found");
                        if (popup) popup.close();
                        return;
                    }
                    
                    const fetchGroupDetails = (groupId, token, retry = false) => {                        
                        return $.ajax({
                            url: self.DepName() + "/getVeridataGroupDetails",
                            type: 'POST',
                            data: JSON.stringify({ 
                                group_id: groupId,
                                token: token 
                            }),
                            contentType: 'application/json',
                            dataType: 'json',
                            timeout: sessionStorage.getItem("timeInetrval")
                        })
                        .then(response => {
                            return {
                                groupId: groupId,
                                comparePairs: response.comparePairs.map(cp => ({
                                    comparePairId: cp.id,
                                    comparePairName: cp.name,
                                    srcTable: cp.srcTable?.name || "N/A",
                                    tgtTable: cp.tgtTable?.name || "N/A"
                                }))
                            };
                        })
                        .catch(err => {
                            if (err.status === 401 && !retry) {
                                console.warn("Token expired. Regenerating...");
                                self.token(null);
                                return self.initToken().then(newToken =>
                                    fetchGroupDetails(groupId, newToken, true)
                                );
                            }
                            console.error("Request failed for group:", groupId, err);
                            return { groupId: groupId, comparePairs: [] };
                        });
                    };

                    self.initToken()
                        .then(token => {
                            const promises = groups.map(group =>
                                fetchGroupDetails(group.id, token)
                            );
                            return Promise.all(promises);
                        })
                        .then(allGroupsData => {
                            const finalResult = allGroupsData.map((grp, idx) => ({
                                groupId: grp.groupId,
                                groupName: groups[idx].name,
                                comparePairs: grp.comparePairs,
                                comparePairProvider: new ArrayDataProvider(grp.comparePairs, {
                                    keyAttributes: 'comparePairId'
                                })
                            }));

                            self.allGroupComparePairs(finalResult);

                            if (popup) popup.close();
                        })
                        .catch(err => {
                            console.error("Failed to fetch all groups:", err);
                            if (popup) popup.close();
                        });
                };


                self.runJob = () => {
                    const data = self.allGroupComparePairs();
                    const groupIds = data.map(item => item.groupId);
                    const comparePairIds = data.flatMap(item =>
                        item.comparePairs.map(cp => cp.comparePairId)
                    );
                    let popup = document.getElementById('popup2');
                    if (popup) popup.open();
                    const runJob = (token, retry = false) => {
                        return $.ajax({
                            url: self.DepName() + "/runVeridataJob",
                            type: 'POST',
                            data: JSON.stringify({ 
                                jobId: self.jobId(),
                                description: self.currentJobDescription(),
                                profileId: self.currentJobProfileId(),
                                groups: groupIds,
                                comparePairs: comparePairIds,
                                srcPartId: "",
                                tgtPartId: "",
                                token: token 
                            }),
                            contentType: 'application/json',
                            dataType: 'json',
                            timeout: sessionStorage.getItem("timeInetrval"),
                            context: self
                        })
                        .then(function (response) {                        
                            if (popup) popup.close();
                            console.log(response);                            
                            self.messages.push({
                                severity: "Success",
                                summary: "Job run Successfully",
                                autoTimeout: 6000
                            });
                        })
                        .catch(function (err) {
                            if (err.status === 401 && !retry) {
                                console.warn("⚠️ Token expired. Regenerating token and retrying...");
                                self.token(null);
                                return self.initToken()
                                    .then(newToken => runJob(newToken, true))
                                    .catch(tokenErr => {
                                        console.error("❌ Failed to refresh token:", tokenErr);
                                    });
                            } else {
                                console.error("❌ Request failed permanently:", err);
                            }
                            if (popup) popup.close();
                        });
                    };
                    self.initToken()
                        .then(token => runJob(token))
                        .catch(err => {
                            console.error("❌ Failed to initialize token:", err);
                        });
                };

                self.handleCollapsibleEvent = (event) => {
                    let collapsibleId = event.target.id; 
                    let groupId = collapsibleId.replace("group_", "");
                    let group = self.currentJobGroupArray().find(g => g.id == groupId);
                    let groupName = group ? group.name : "";
                    // self.getGroupDetails(groupId);
                };

                self.groupArray = ko.observableArray()
                self.getGroups = () => {
                    const fetchGroups = (token, retry = false) => {
                        return $.ajax({
                            url: self.DepName() + "/getVeridataGroups",
                            type: 'POST',
                            data: JSON.stringify({ token: token }),
                            contentType: 'application/json',
                            dataType: 'json',
                            timeout: sessionStorage.getItem("timeInetrval"),
                            context: self
                        })
                        .then(function (groups) {
                            self.groupArray(groups);
                        })
                        .catch(function (err) {
                            if (err.status === 401 && !retry) {
                                console.warn("⚠️ Token expired. Regenerating token and retrying...");
                                self.token(null);
                                return self.initToken()
                                    .then(newToken => fetchGroups(newToken, true))
                                    .catch(tokenErr => {
                                        console.error("❌ Failed to refresh token:", tokenErr);
                                    });
                            } else {
                                console.error("❌ Request failed permanently:", err);
                            }

                        });
                    };
                    self.initToken()
                        .then(token => fetchGroups(token))
                        .catch(err => {
                            console.error("❌ Failed to initialize token:", err);
                        });
                };
                self.groupProvider = new ArrayDataProvider(self.groupArray, {
                    keyAttributes: 'id'
                });

                self.selectedItems = ko.observable({
                    row: new ojkeyset_1.KeySetImpl(),
                    column: new ojkeyset_1.KeySetImpl()
                });

                // self.selectionInfo = ko.observable('');
                self.selectionInfo = ko.observable([]); 
                self.selectedChangedListener = (event) => {
                    let selectionText = "";
                    const rowKeySet = event.detail.value.row;
                    if (rowKeySet.isAddAll()) {                        
                        const iterator = event.detail.value.row.deletedValues();
                        const allIds = self.groupArray().map(item => item.id);
                        iterator.forEach(function (key) {
                            selectionText = selectionText.length === 0 ? `${key}` : `${selectionText}, ${key}`;
                        });
                        if (iterator.size > 0) {
                            selectionText = ' except ' + selectionText;
                        }
                        
                        const deleted = Array.from(rowKeySet.deletedValues());
                        const finalIds = allIds.filter(id => !deleted.includes(id));
                        
                        self.selectionInfo(finalIds);
                        selectionText = 'All rows are selected' + selectionText;
                    }
                    else {
                        const row = event.detail.value.row;
                        const column = event.detail.value.column;
                        if (row.values().size > 0) {
                            row.values().forEach(function (key) {
                                selectionText += selectionText.length === 0 ? key : ', ' + key;
                            });
                            selectionText = 'Row Keys: ' + selectionText;
                        }
                        if (column.values().size > 0) {
                            column.values().forEach(function (key) {
                                selectionText += selectionText.length === 0 ? key : ', ' + key;
                            });
                            selectionText = 'Column Keys: ' + selectionText;
                        }
                        const selectedIds = Array.from(rowKeySet.values());
                        self.selectionInfo(selectedIds);
                    }                    
                };

                self.createJob = ()=>{
                    document.getElementById("jobsList").style.display = "none"
                    document.getElementById("createJob").style.display = "block"
                    self.getProfiles();
                    self.getGroups();
                }

                self.cancelAddJob = ()=>{
                    document.getElementById("jobsList").style.display = "block"
                    document.getElementById("createJob").style.display = "none"
                    self.getJobs(); 
                    self.jobName(),
                    self.jobDescription(),
                    self.jobProfileId()
                    self.selectionInfo([]);
                    self.selectedItems({ row: new ojkeyset_1.KeySetImpl(), column: new ojkeyset_1.KeySetImpl() });
                }

                self.addJob = ()=>{
                    const valid = self._checkValidationGroup();
                    if (!valid) {
                        console.error("❌ Validation failed");
                        return;
                    }

                    let selectedGroupIds = self.selectionInfo();
                    if (!selectedGroupIds || selectedGroupIds.length === 0) {
                        console.error("❌ No groups selected");
                        self.messages.push({
                            severity: "error",
                            summary: "Please select at least one group",
                            autoTimeout: 6000
                        });
                        return;
                    }

                    let popup = document.getElementById('popup2');
                    if (popup) popup.open();

                    const postJob = (token, retry = false) => {
                        return $.ajax({
                            url: self.DepName() + "/addVeridataJobs",
                            type: 'POST',
                            data: JSON.stringify({
                                name: self.jobName(),
                                description: self.jobDescription(),
                                jobProfileId: self.jobProfileId(),
                                groups: selectedGroupIds,
                                token: token
                            }),
                            contentType: "application/json", 
                            dataType: 'json',
                            timeout: sessionStorage.getItem("timeInetrval"),
                            context: self
                        })
                        .then(function (response) {
                            if (popup) popup.close();
                            self.cancelAddJob()
                            self.jobName(),
                            self.jobDescription(),
                            self.jobProfileId()
                        })
                        .catch(function (err) {
                            console.error("❌ Failed to create Job:", err);
                            if (err.status === 401 && !retry) {
                                console.warn("⚠️ Token expired. Regenerating token and retrying...");
                                self.token(null); 
                                return self.initToken()
                                    .then(newToken => postJob(newToken, true))
                                    .catch(tokenErr => {
                                        console.error("❌ Failed to refresh token:", tokenErr);
                                        if (popup) popup.close();
                                    });
                            } else {
                                if (popup) popup.close();
                            }
                        });
                    }
                    self.initToken()
                        .then(token => postJob(token))
                        .catch(err => {
                            console.error("❌ Failed to initialize token:", err);
                            if (popup) popup.close();
                        });
                }

                self._checkValidationGroup = () => {
                    const jobValidator = document.getElementById('JobAddValidator');
                    if (jobValidator.valid === 'valid') {
                        return true;
                    }
                    else {
                        jobValidator.showMessages();
                        jobValidator.focusOn('@firstInvalidShown');
                        return false;
                    }
                }

                self.connected = function () { 
                    if (sessionStorage.getItem("userName")==null) {
                        oj.Router.rootInstance.go('signin');
                    }
                    else{
                        app.onAppSuccess(); 
                        self.getProfiles()
                        self.getJobs();
                        const accordion = document.getElementById("dynamicAccordion");
                        accordion.addEventListener("ojBeforeExpand", self.handleCollapsibleEvent);
                        accordion.addEventListener("ojExpand", self.handleCollapsibleEvent);
                    }
                };
            }
            getDetailItemInitialDisplay(index) {
                return index < 3 ? '' : 'none';
            }
            getMasterItemInitialDisplay(index) {
                return index < 3 ? '' : 'none';
            }
            getMasterItemLabelId(index) {
                return 'masterLabel' + index;
            }
            isMasterItemSelected(index) {
                return this.currDetailPage().index === index;
            }
            getMasterItemLabelledBy(index) {
                let labelledBy = this.getMasterItemLabelId(index);
                if (this.isMasterItemSelected(index)) {
                    labelledBy += ' masterItemSelectedLabel';
                }
                return labelledBy;
            }
        }
        return AgentJobsModel;
    }
);
